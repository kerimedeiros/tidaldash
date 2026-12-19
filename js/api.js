// NOAA CO-OPS (tides, water temperature) and the National Weather Service. Free, no key, called from the browser.
import { HOUR, DAY, parseRows, milesBetween, tidyName } from './lib.js';
import { cacheGet, cacheSet } from './store.js';

const DATA =
  'https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?application=tidaldash&units=english&time_zone=gmt&format=json';
const META = 'https://api.tidesandcurrents.noaa.gov/mdapi/prod/webapi/stations.json?type=';
const NWS = 'https://api.weather.gov';

async function getJSON(url, tries = 2) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
      const body = await r.json().catch(() => null);
      if (r.ok && body && !body.error) return body;
      const e = new Error(body?.error?.message?.trim() || body?.detail || `The server answered ${r.status}`);
      e.status = r.status;
      throw e;
    } catch (e) {
      const permanent = e.status && e.status < 500 && e.status !== 429;
      if (i >= tries || permanent) throw e;
      await new Promise((ok) => setTimeout(ok, 900 * i));
    }
  }
}
/** Fresh copy if it is recent enough, else the network, else whatever was saved. */
async function cached(key, maxAge, load) {
  const hit = cacheGet(key);
  if (hit && Date.now() - hit.at < maxAge) return { data: hit.data, at: hit.at, stale: false };
  try {
    const data = await load();
    cacheSet(key, data);
    return { data, at: Date.now(), stale: false };
  } catch (e) {
    if (hit) return { data: hit.data, at: hit.at, stale: true };
    throw e;
  }
}

/* Stations are stored as small arrays: the full NOAA list is 2 MB, this is about 200 KB. */
const pack = (b) =>
  b.stations
    .filter((s) => Number.isFinite(+s.lat) && Number.isFinite(+s.lng))
    .map((s) => [s.id, tidyName(s.name), s.state || '', +(+s.lat).toFixed(3), +(+s.lng).toFixed(3), s.type || '']);
const unpack = ([id, name, state, lat, lng, type]) => ({ id, name, state, lat, lng, type });
let stationList;
export function stations() {
  stationList ??= cached('stations.tide', 30 * DAY, async () => pack(await getJSON(META + 'tidepredictions')))
    .then((r) => r.data.map(unpack))
    .catch((e) => {
      stationList = null;
      throw e;
    });
  return stationList;
}

/** Ten days of predictions starting the day before `from`. */
export async function tides(station, from) {
  const begin = new Date(from - DAY).toISOString().slice(0, 10).replaceAll('-', '');
  const url = `${DATA}&product=predictions&datum=MLLW&station=${station.id}&begin_date=${begin}&range=240&interval=`;
  return cached(`tide.${station.id}.${begin}`, 7 * DAY, async () => {
    // Subordinate stations (type S) only publish highs and lows. Reference stations also have a full curve.
    const [hilo, curve] = await Promise.all([
      getJSON(url + 'hilo'),
      station.type === 'R' ? getJSON(url + '15').catch(() => null) : null,
    ]);
    const peaks = parseRows(hilo.predictions || []);
    if (peaks.length < 2) throw new Error('NOAA has no predictions for this station on these dates');
    return { peaks, curve: curve?.predictions ? parseRows(curve.predictions).map((p) => [p.t / 60000, p.v]) : null };
  }).then((r) => ({ ...r, peaks: r.data.peaks, curve: r.data.curve?.map(([t, v]) => ({ t: t * 60000, v })) ?? null }));
}

const point = (s) =>
  cached(`point.${s.id}`, 30 * DAY, async () => {
    const p = (await getJSON(`${NWS}/points/${+s.lat.toFixed(4)},${+s.lng.toFixed(4)}`)).properties;
    return { tz: p.timeZone, hourly: p.forecastHourly, daily: p.forecast };
  }).then((r) => r.data);

/** The station's time zone. Outside NWS coverage, estimate it from the station's longitude (15 degrees per hour). Never uses the device. */
export async function timeZone(s) {
  try {
    const tz = (await point(s)).tz;
    if (tz) return { tz, guessed: false };
  } catch {
    /* below */
  }
  const h = Math.round(s.lng / 15);
  return { tz: h ? `Etc/GMT${h > 0 ? '-' : '+'}${Math.abs(h)}` : 'Etc/GMT', guessed: true }; // these zone names have their signs reversed
}

export async function weather(s) {
  const p = await point(s);
  if (!p.hourly) throw new Error('No forecast for this spot');
  const slim = (b) =>
    b.properties.periods.map((x) => ({
      t: Date.parse(x.startTime),
      end: Date.parse(x.endTime),
      day: x.isDaytime,
      f: x.temperatureUnit === 'C' ? x.temperature * 1.8 + 32 : x.temperature,
      wind: x.windSpeed,
      dir: x.windDirection,
      text: x.shortForecast,
      rain: x.probabilityOfPrecipitation?.value ?? 0,
    }));
  return cached(`wx.${s.id}`, HOUR / 2, async () => {
    const [h, d] = await Promise.all([getJSON(p.hourly, 3), getJSON(p.daily, 3)]);
    return { hourly: slim(h), daily: slim(d) };
  });
}
export async function alerts(s) {
  const b = await getJSON(`${NWS}/alerts/active?point=${+s.lat.toFixed(4)},${+s.lng.toFixed(4)}`);
  return b.features
    .map((f) => f.properties)
    .filter((p) => p.status === 'Actual' && p.event !== 'Test Message')
    .map((p) => ({
      event: p.event,
      start: Date.parse(p.onset || p.effective),
      end: Date.parse(p.ends || p.expires),
      text: p.description || '',
      advice: p.instruction || '',
    }));
}
/** Latest reading from the nearest working water sensor within 40 miles, or null. */
export async function waterTemp(s) {
  const list = (await cached('stations.water', 30 * DAY, async () => pack(await getJSON(META + 'watertemp')))).data.map(
    unpack,
  );
  const near = list
    .map((x) => ({ ...x, mi: milesBetween(s, x) }))
    .filter((x) => x.mi < 40)
    .sort((a, b) => a.mi - b.mi)
    .slice(0, 4);
  for (const x of near) {
    try {
      const b = await getJSON(`${DATA}&product=water_temperature&station=${x.id}&date=latest`, 1);
      const r = parseRows(b.data || [])[0];
      if (r && Date.now() - r.t < 6 * HOUR) return { f: r.v, t: r.t, name: x.name, mi: x.mi };
    } catch {
      /* sensor is down: try the next one */
    }
  }
  return null;
}
