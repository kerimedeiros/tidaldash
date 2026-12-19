import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as L from '../js/lib.js';
import { cleanSettings, DEFAULT_ORDER } from '../js/store.js';
const A = createRequire(import.meta.url)('../vendor/astronomy.min.js');
const NY = 'America/New_York',
  near = (a, b, mins) =>
    assert.ok(Math.abs(a - b) <= mins * L.MIN, `${new Date(a).toISOString()} vs ${new Date(b).toISOString()}`);

test('local midnight, including both daylight saving changes', () => {
  assert.equal(L.dayStart('2026-12-19', NY), Date.UTC(2026, 11, 19, 5));
  assert.equal(L.dayStart('2026-07-04', NY), Date.UTC(2026, 6, 4, 4));
  assert.equal((L.dayStart('2026-03-09', NY) - L.dayStart('2026-03-08', NY)) / L.HOUR, 23);
  assert.equal((L.dayStart('2026-11-02', NY) - L.dayStart('2026-11-01', NY)) / L.HOUR, 25);
  assert.equal(L.dayStart('2026-12-19', 'Pacific/Guam'), Date.UTC(2026, 11, 18, 14));
});
// Real NOAA rows for Boston (8443970), GMT.
const peaks = L.parseRows([
  { t: '2026-12-18 04:12', v: '1.039', type: 'L' },
  { t: '2026-12-18 10:28', v: '9.158', type: 'H' },
  { t: '2026-12-18 16:45', v: '1.219', type: 'L' },
  { t: '2026-12-18 22:51', v: '8.67', type: 'H' },
]);
test('NOAA rows parse and the curve passes through every peak', () => {
  assert.equal(L.clock(peaks[1].t, NY, false), '5:28 AM');
  assert.equal(L.clock(peaks[3].t, NY, true), '17:51');
  for (const p of peaks.slice(0, 3)) assert.ok(Math.abs(L.heightAt(p.t, peaks) - p.v) < 1e-9);
  assert.equal(L.heightAt(0, peaks), null);
  assert.equal(
    L.heightAt(
      50,
      [],
      [
        { t: 0, v: 1 },
        { t: 100, v: 3 },
      ],
    ),
    2,
  );
});
test('highlight windows', () => {
  assert.ok(L.isHighlighted(peaks[1].t + 1.9 * L.HOUR, 'high', peaks));
  assert.ok(!L.isHighlighted(peaks[1].t + 2.1 * L.HOUR, 'high', peaks));
  assert.ok(L.isHighlighted(peaks[1].t, 'above', peaks, null, 2));
  assert.ok(!L.isHighlighted(peaks[2].t, 'above', peaks, null, 2));
});
test('sun and moon match the US Naval Observatory for Dec 19, 2026 in Boston', () => {
  const s = L.dayStart('2026-12-19', NY);
  const k = L.skyFor(A, 42.354, -71.05, s, s + L.DAY);
  const at = (h, m) => s + h * L.HOUR + m * L.MIN;
  near(k.sunrise, at(7, 9), 1.5);
  near(k.sunset, at(16, 14), 1.5);
  near(k.moonset, at(1, 55), 1.5);
  near(k.moonrise, at(12, 32), 1.5);
  assert.equal(k.phase, 'Waxing gibbous');
  assert.ok(Math.abs(k.lit - 75) <= 2);
  const p = L.nextPhases(A, s, 3);
  assert.deepEqual(
    p.map((x) => x.name),
    ['Full moon', 'Last quarter', 'New moon'],
  );
  near(p[0].t, Date.UTC(2026, 11, 24, 1, 28), 2);
});
test('station search needs every word', () => {
  const list = [
    { id: '8443970', name: 'Boston', state: 'MA' },
    { id: '8452660', name: 'Newport', state: 'RI' },
    { id: '9435380', name: 'South Beach, Newport', state: 'OR' },
  ];
  assert.deepEqual(
    L.searchStations(list, 'newport').map((s) => s.id),
    ['8452660', '9435380'],
  );
  assert.deepEqual(
    L.searchStations(list, 'newport or').map((s) => s.id),
    ['9435380'],
  );
  assert.deepEqual(
    L.searchStations(list, 'Rhode Island').map((s) => s.id),
    ['8452660'],
  );
  assert.equal(L.tidyName('PAGO PAGO Harbor'), 'Pago Pago Harbor');
});
test('weather words and wind', () => {
  assert.equal(L.windMph('5 to 10 mph'), 10);
  assert.equal(L.wxKind('Mostly Cloudy'), 'cloud');
  assert.equal(L.wxKind('Partly Sunny'), 'part');
  assert.equal(L.wxKind('Chance Rain Showers'), 'rain');
  assert.equal(L.wxKind('Clear', false), 'moon');
});
test('damaged saved settings fall back safely', () => {
  assert.deepEqual(cleanSettings(null).order, DEFAULT_ORDER);
  const s = cleanSettings({
    units: 'furlongs',
    favs: [{ id: '<img>' }],
    order: ['moon', 'moon', 'nope', 'constructor'],
    range: 7,
  });
  assert.equal(s.units, 'ft');
  assert.deepEqual(s.favs, []);
  assert.deepEqual(s.order, ['moon']);
  assert.equal(s.range, 7);
});
test('location is asked for in one place only, and never watched', () => {
  const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
  const scripts = readdirSync(new URL('../js', import.meta.url), { recursive: true }).filter((f) => f.endsWith('.js'));
  const asking = scripts.filter((file) => /geolocation|getCurrentPosition/i.test(read('js/' + file)));
  assert.deepEqual(asking, ['stations.js']);
  assert.equal(read('js/stations.js').match(/getCurrentPosition/g).length, 1);
  for (const file of ['index.html', 'sw.js', ...scripts.map((f) => 'js/' + f)])
    assert.doesNotMatch(read(file), /watchPosition/, file);
});
test('also nearby: closest first, no repeats, nothing far away', () => {
  const boston = { id: 'boston', name: 'Boston', lat: 42.354, lng: -71.05 };
  const list = [
    boston,
    { id: 'lynn', lat: 42.458, lng: -70.943 },
    { id: 'boston-light', lat: 42.328, lng: -70.89 },
    { id: 'newport', lat: 41.505, lng: -71.326 },
  ];
  const groups = L.alsoNearby([boston], list);
  assert.deepEqual(
    groups[0].near.map((s) => s.id),
    ['boston-light', 'lynn'],
  );
  assert.equal(L.alsoNearby([boston, list[2]], list).length, 1);
});
test('the chart marks every foot, unless the tide is huge', () => {
  assert.deepEqual(L.ticks(-0.5, 4.9), [0, 1, 2, 3, 4]);
  assert.deepEqual(L.ticks(0, 1.6, 'm'), [0, 0.5, 1, 1.5]);
  assert.deepEqual(L.ticks(-1.64, 13.2), [0, 2, 4, 6, 8, 10, 12]); // Boston
  assert.ok(L.ticks(-5, 33).length <= 9); // Anchorage, Alaska
});
test('new visitors get the example station; people with a saved station keep theirs', () => {
  const fresh = cleanSettings(null);
  assert.deepEqual([fresh.station.name, fresh.picked, fresh.favs.length], ['Boston', false, 0]);
  assert.equal(cleanSettings(fresh).picked, false); // still an example after a reload
  const station = { id: '8418150', name: 'Portland', state: 'ME', lat: 43.658, lng: -70.244, type: 'R' };
  const old = cleanSettings({ station, favs: [station], show: 'high', units: 'm' });
  assert.deepEqual(
    [old.station.id, old.picked, old.favs.length, old.show, old.weekShow, old.units],
    ['8418150', true, 1, 'low', 'low', 'm'],
  );
  assert.equal(cleanSettings({ version: 2, show: 'high' }).show, 'high');
  assert.equal(cleanSettings(null).wind, 'mph');
  assert.equal(cleanSettings({ version: 2, wind: 'kn' }).wind, 'mph'); // switched once
  assert.equal(cleanSettings({ version: 3, wind: 'kn' }).wind, 'kn'); // then your choice sticks
});
test('beachcombing times: around low tide, in daylight, not already over', () => {
  const at = (h) => h * L.HOUR;
  const low = (h, v) => ({ t: at(h), v, hi: false });
  const day = (date, n, peaks) => ({ date, peaks, sky: { sunrise: at(n * 24 + 7), sunset: at(n * 24 + 16) } });
  const days = [
    day('a', 0, [low(1, -2), low(12, 0.3)]),
    day('b', 1, [low(24 + 15.5, -0.4)]),
    day('c', 2, [low(48 + 18.5, -1)]),
  ];
  const times = L.beachTimes(days, 0, () => 5);
  assert.deepEqual(
    times.map((x) => [x.date, x.start / L.HOUR, x.end / L.HOUR]),
    [
      ['a', 10, 13],
      ['b', 37.5, 40],
    ],
  ); // night lows left out, sunset trims b
  assert.equal(L.bestBeachTime(times).date, 'b');
  assert.deepEqual(
    L.beachTimes(days, at(14), () => 5).map((x) => x.date),
    ['b'],
  );
  assert.equal(L.bestBeachTime([]), null);
  // A very low tide just after sunset must not beat a slightly higher one you can actually see.
  const dusk = [day('a', 0, [low(12, -0.3)]), day('b', 1, [low(24 + 17, -0.9)])];
  assert.equal(L.bestBeachTime(L.beachTimes(dusk, 0, () => 0.2)).date, 'a');
});
test('older layouts: untouched ones get the short list, arranged ones are kept', () => {
  assert.deepEqual(
    cleanSettings({ version: 3, order: ['level', 'high', 'low', 'sun', 'tide', 'week', 'peak', 'moon', 'wx'] }).order,
    DEFAULT_ORDER,
  );
  assert.deepEqual(
    cleanSettings({ version: 4, order: ['best', 'low', 'level', 'high', 'sun', 'tide', 'week', 'peak', 'wx', 'moon'] })
      .order,
    DEFAULT_ORDER,
  );
  assert.deepEqual(cleanSettings({ version: 4, order: ['best', 'moon', 'tide', 'week'] }).order, ['moon', 'week']); // first-screen cards are not in the list
  assert.equal(cleanSettings(null).more, false);
  assert.deepEqual(cleanSettings({ version: 4, order: ['moon'], hl: 'none' }).order, ['moon']);
});
test('solar noon', () => {
  const sky = { sunrise: 7 * L.HOUR, sunset: 16 * L.HOUR };
  assert.equal(L.solarNoon(sky), 11.5 * L.HOUR);
  // Solar noon from the US Naval Observatory for Dec 19, 2026 in Boston: 11:41 AM.
  const s = L.dayStart('2026-12-19', NY);
  near(L.solarNoon(L.skyFor(A, 42.354, -71.05, s, s + L.DAY)), s + 11 * L.HOUR + 41 * L.MIN, 1.5);
});
test('alerts: finished ones dropped, active first, then most serious; official text split into parts', () => {
  const a = (event, start, end) => ({ event, start, end });
  const list = [
    a('Coastal Flood Watch', 50, 90),
    a('Wind Advisory', 1, 20),
    a('Gale Warning', 60, 80),
    a('Coastal Flood Warning', 2, 30),
    a('Old Advisory', 0, 5),
  ];
  assert.deepEqual(
    L.sortAlerts(list, 10).map((x) => x.event),
    ['Coastal Flood Warning', 'Wind Advisory', 'Gale Warning', 'Coastal Flood Watch'],
  );
  assert.deepEqual(
    L.alertParts('* WHAT...Minor flooding\nexpected.\n\n* ADDITIONAL DETAILS...High tide\nat noon.\n\nPlain note.'),
    [
      { label: 'What', body: 'Minor flooding expected.' },
      { label: 'Additional details', body: 'High tide at noon.' },
      { label: '', body: 'Plain note.' },
    ],
  );
});
