// Pure functions only: time zones, tide math, sun and moon. No DOM, no network.
export const MIN = 60e3;
export const HOUR = 3600e3;
export const DAY = 24 * HOUR;

/* ---------- time zones ---------- */
const formatters = new Map();
function formatter(tz, opts) {
  const key = tz + JSON.stringify(opts);
  if (!formatters.has(key)) formatters.set(key, new Intl.DateTimeFormat('en-US', { timeZone: tz, ...opts }));
  return formatters.get(key);
}
export function localParts(ms, tz) {
  const parts = formatter(tz, {
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(ms);
  return Object.fromEntries(parts.map((p) => [p.type, +p.value]));
}
export const localDate = (ms, tz) => {
  const p = localParts(ms, tz);
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
};
function offsetAt(ms, tz) {
  const p = localParts(ms, tz);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
}
/** Epoch ms of local midnight for a YYYY-MM-DD date. Handles daylight saving changes. */
export function dayStart(date, tz) {
  const utc = Date.parse(date + 'T00:00:00Z');
  let t = utc - offsetAt(utc, tz);
  t = utc - offsetAt(t, tz);
  return t;
}
export const addDays = (date, n) => new Date(Date.parse(date + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
export const fmtDate = (date, opts) => formatter('UTC', opts).format(Date.parse(date + 'T00:00:00Z'));
export function clock(ms, tz, h24) {
  const t = Math.round(ms / MIN) * MIN;
  return formatter(
    tz,
    h24 ? { hourCycle: 'h23', hour: '2-digit', minute: '2-digit' } : { hour: 'numeric', minute: '2-digit' },
  )
    .format(t)
    .replace(/\u202f/g, ' ');
}
export function duration(ms) {
  const m = Math.max(0, Math.round(ms / MIN));
  const h = Math.floor(m / 60);
  return (h ? `${h} h ` : '') + `${m % 60} min`;
}

/* ---------- tides ---------- */
/** Parse NOAA rows whose times are GMT. */
export const parseRows = (rows) =>
  rows
    .map((r) => ({ t: Date.parse(r.t.replace(' ', 'T') + 'Z'), v: +r.v, ...(r.type ? { hi: r.type[0] === 'H' } : {}) }))
    .filter((r) => Number.isFinite(r.t) && Number.isFinite(r.v));

/** The two peaks on either side of t, or null outside the data. */
export function around(peaks, t) {
  for (let i = 1; i < peaks.length; i++) if (peaks[i].t > t && peaks[i - 1].t <= t) return [peaks[i - 1], peaks[i]];
  return null;
}
/** Height at t. Uses NOAA's own curve when there is one, else a cosine between peaks. */
export function heightAt(t, peaks, curve) {
  if (curve?.length) {
    let lo = 0;
    let hi = curve.length - 1;
    if (t >= curve[lo].t && t <= curve[hi].t) {
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (curve[mid].t <= t) lo = mid;
        else hi = mid;
      }
      const a = curve[lo];
      const b = curve[hi];
      return a.v + ((b.v - a.v) * (t - a.t)) / (b.t - a.t);
    }
  }
  const s = around(peaks, t);
  if (!s) return null;
  const [a, b] = s;
  const progress = (t - a.t) / (b.t - a.t); // 0 at the first peak, 1 at the next
  return a.v + ((b.v - a.v) * (1 - Math.cos(Math.PI * progress))) / 2;
}
/** Times to be on the beach: 2 hours before each low tide to 1 hour after, trimmed to daylight. Skips ones that are over or too short. */
export function beachTimes(days, now, heightOf) {
  const times = [];
  for (const d of days) {
    const { sunrise, sunset } = d.sky;
    if (!sunrise || !sunset || sunset < sunrise) continue;
    for (const low of d.peaks.filter((p) => !p.hi)) {
      const start = Math.max(low.t - 2 * HOUR, sunrise);
      const end = Math.min(low.t + HOUR, sunset);
      if (end - start < 45 * MIN || end <= now) continue;
      // If low tide itself is in the dark, the water is lowest at the daylight end nearest to it.
      const lowestAt = Math.min(end, Math.max(start, low.t));
      times.push({ date: d.date, low, start, end, lowestAt, lowest: lowestAt === low.t ? low.v : heightOf(lowestAt) });
    }
  }
  return times;
}
/** Solar noon, when the sun is highest, is halfway between sunrise and sunset. */
export const solarNoon = (sky) => (sky.sunrise + sky.sunset) / 2;
/** The best one has the lowest water you can see in daylight, because that uncovers the most beach. */
export const bestBeachTime = (times) => times.reduce((best, x) => (!best || x.lowest < best.lowest ? x : best), null);
export function isHighlighted(t, mode, peaks, curve, threshold) {
  if (mode === 'none') return false;
  if (mode === 'above') {
    const h = heightAt(t, peaks, curve);
    return h !== null && h >= threshold;
  }
  const s = around(peaks, t);
  if (!s) return false;
  const [a, b] = s;
  if (mode === 'fast') {
    const f = (t - a.t) / (b.t - a.t);
    return f > 0.3 && f < 0.7;
  }
  const wantHigh = mode === 'high';
  return (a.hi === wantHigh && t - a.t <= 2 * HOUR) || (b.hi === wantHigh && b.t - t <= 2 * HOUR);
}
/** Axis marks: every foot (or half meter) for small tides, wider steps for big ones, so there are never more than about eight. */
export function ticks(min, max, units = 'ft', most = 8) {
  const steps = units === 'm' ? [0.5, 1, 2, 5] : [1, 2, 5, 10];
  const step = steps.find((s) => (max - min) / s <= most) ?? 20;
  const out = [];
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(Math.round(v * 10) / 10 || 0); // || 0 turns JavaScript's odd "-0" into 0
  return out;
}
export function milesBetween(a, b) {
  const r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r;
  const dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}
export const STATES = {
  AL: 'Alabama',
  AK: 'Alaska',
  AS: 'American Samoa',
  CA: 'California',
  CT: 'Connecticut',
  DE: 'Delaware',
  DC: 'District of Columbia',
  FL: 'Florida',
  GA: 'Georgia',
  GU: 'Guam',
  HI: 'Hawaii',
  LA: 'Louisiana',
  ME: 'Maine',
  MD: 'Maryland',
  MA: 'Massachusetts',
  FM: 'Micronesia',
  MS: 'Mississippi',
  NH: 'New Hampshire',
  NJ: 'New Jersey',
  NY: 'New York',
  NC: 'North Carolina',
  OR: 'Oregon',
  PA: 'Pennsylvania',
  PR: 'Puerto Rico',
  RI: 'Rhode Island',
  SC: 'South Carolina',
  TX: 'Texas',
  VI: 'Virgin Islands',
  VA: 'Virginia',
  WA: 'Washington',
};
/** Stations where every word typed starts a word of the name, state or id. */
export function searchStations(list, query) {
  const words = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  if (!words.length) return [];
  const hits = [];
  for (const s of list) {
    // Match the start of words, so "or" finds Oregon but not newpORt.
    const tokens = `${s.name} ${s.state} ${STATES[s.state] || ''} ${s.id}`.toLowerCase().split(/[^a-z0-9]+/);
    if (words.every((w) => tokens.some((token) => token.startsWith(w))))
      hits.push([s.name.toLowerCase().startsWith(words[0]) ? 0 : 1, s]);
  }
  return hits.sort((a, b) => a[0] - b[0] || a[1].name.localeCompare(b[1].name)).map((h) => h[1]);
}
/** Other stations close to each match. Names often leave out the town, so a search can miss the closest one. */
export function alsoNearby(matches, list, count = 5, maxMiles = 25) {
  const used = new Set(matches.map((s) => s.id));
  const groups = [];
  for (const match of matches) {
    const near = list
      .filter((s) => !used.has(s.id)) // skip anything already on screen
      .map((s) => ({ ...s, miles: milesBetween(match, s) })) // measure the distance to each one
      .filter((s) => s.miles <= maxMiles) // drop the far ones
      .sort((a, b) => a.miles - b.miles) // closest first
      .slice(0, count); // keep the first few
    near.forEach((s) => used.add(s.id));
    if (near.length) groups.push({ match, near });
  }
  return groups;
}
/** The closest stations to a point: measure every one, sort by distance, keep the first few. */
export const nearestStations = (point, list, count = 12) =>
  list
    .map((s) => ({ ...s, miles: milesBetween(point, s) }))
    .sort((a, b) => a.miles - b.miles)
    .slice(0, count);
/** "PAGO PAGO Harbor" and "BOSTON" read better in title case. */
export const tidyName = (n) => n.replace(/\b[A-Z]{3,}\b/g, (w) => w[0] + w.slice(1).toLowerCase()).trim();

/* ---------- sun and moon (A = the astronomy-engine library) ---------- */
export function skyFor(A, lat, lng, start, end) {
  const obs = new A.Observer(lat, lng, 0);
  const find = (body, dir) => {
    const e = A.SearchRiseSet(body, obs, dir, new Date(start), (end - start) / DAY);
    const t = e?.date.getTime();
    return t !== undefined && t < end ? t : null;
  };
  const noon = new Date((start + end) / 2);
  const angle = A.MoonPhase(noon);
  return {
    sunrise: find(A.Body.Sun, 1),
    sunset: find(A.Body.Sun, -1),
    moonrise: find(A.Body.Moon, 1),
    moonset: find(A.Body.Moon, -1),
    angle,
    lit: Math.round(A.Illumination(A.Body.Moon, noon).phase_fraction * 100),
    phase: phaseName(A, start, end, angle),
  };
}
const QUARTERS = ['New moon', 'First quarter', 'Full moon', 'Last quarter'];
function phaseName(A, start, end, angle) {
  const q = A.SearchMoonQuarter(new Date(start));
  if (q.time.date.getTime() < end) return QUARTERS[q.quarter];
  return ['Waxing crescent', 'Waxing gibbous', 'Waning gibbous', 'Waning crescent'][Math.floor((angle % 360) / 90)];
}
export function nextPhases(A, from, count = 4) {
  const out = [];
  let q = A.SearchMoonQuarter(new Date(from));
  while (out.length < count) {
    out.push({ name: QUARTERS[q.quarter], t: q.time.date.getTime() });
    q = A.NextMoonQuarter(q);
  }
  return out;
}
/** SVG path of the lit part of a moon of radius r, from its phase angle (0 new, 180 full). */
export function moonPath(angle, r) {
  const waxing = angle < 180;
  const lit = (1 - Math.cos((angle * Math.PI) / 180)) / 2;
  const rx = (r * Math.abs(1 - 2 * lit)).toFixed(2);
  const bulge = lit > 0.5 === waxing ? 1 : 0;
  return `M0 ${-r}A${r} ${r} 0 0 ${waxing ? 1 : 0} 0 ${r}A${rx} ${r} 0 0 ${bulge} 0 ${-r}Z`;
}

/* ---------- weather alerts ---------- */
/** Warning = happening or about to, take action. Watch = possible. Advisory = a nuisance, be careful. */
export const alertLevel = (event) => (/warning/i.test(event) ? 3 : /watch/i.test(event) ? 2 : 1);
/** Drop finished alerts. Put ones already in effect first, then the most serious. */
export const sortAlerts = (list, now) =>
  list
    .filter((a) => !(a.end <= now))
    .sort(
      (a, b) => (a.start > now) - (b.start > now) || alertLevel(b.event) - alertLevel(a.event) || a.start - b.start,
    );
/** The weather service writes "* WHAT...Minor flooding.\n\n* WHEN...". Split that into labels and sentences. */
export const alertParts = (text) =>
  text
    .split(/\n\s*\n/)
    .map((block) => {
      const m = block.trim().match(/^\*\s*([A-Z][A-Z /&]+?)\.\.\.([\s\S]*)$/);
      const body = (m ? m[2] : block).trim().replace(/\n(?!\.)/g, ' ');
      return { label: m ? m[1][0] + m[1].slice(1).toLowerCase() : '', body };
    })
    .filter((p) => p.body);

/* ---------- weather ---------- */
export const windMph = (s) => Math.max(0, ...(String(s).match(/\d+/g) || [0]).map(Number));
export function wxKind(text, day = true) {
  const t = String(text).toLowerCase();
  if (/thunder/.test(t)) return 'storm';
  if (/snow|sleet|flurr|ice|freezing|blizzard/.test(t)) return 'snow';
  if (/rain|shower|drizzle/.test(t)) return 'rain';
  if (/fog|haze|mist|smoke/.test(t)) return 'fog';
  if (/partly|mostly (sunny|clear)/.test(t)) return day ? 'part' : 'cloud';
  if (/cloud|overcast/.test(t)) return 'cloud';
  return day ? 'sun' : 'moon';
}
