// Everything the app remembers lives in this browser's localStorage.
// `settings` is the user's choices. `cache` is a copy of recent downloads, for speed and bad signal.
const SETTINGS = 'tidaldash.settings.v1';
const CACHE = 'tidaldash.cache.';
const MAX_CACHE = 30;

export const WIDGETS = {
  best: 'Best time to beachcomb',
  level: 'Water level',
  high: 'Next high tide',
  low: 'Next low tide',
  sun: 'Daylight hours',
  tide: 'Tide height',
  week: 'Highest or lowest tide each day',
  peak: 'Time of day for high or low tides',
  moon: 'Moon',
  wx: 'Weather',
  table: 'Tide table',
  clock: 'Tide clock',
};
// These two are always on the first screen. The rest live under "More details".
export const PINNED = ['best', 'tide'];
export const DEFAULT_ORDER = ['low', 'level', 'high', 'sun', 'wx', 'moon'];
const ORDER_V4 = ['best', 'low', 'level', 'high', 'sun', 'tide', 'week', 'peak', 'wx', 'moon'];
const ORDER_V3 = ['level', 'high', 'low', 'sun', 'tide', 'week', 'peak', 'moon', 'wx'];
// New visitors see Boston as an example: a place most people know, with big tides. It is the same for everyone and says nothing about where they are.
const EXAMPLE = { id: '8443970', name: 'Boston', state: 'MA', lat: 42.354, lng: -71.05, type: 'R' };
// picked: false means nobody has chosen a station yet.
const defaults = () => ({
  version: 5,
  more: false,
  station: EXAMPLE,
  picked: false,
  favs: [],
  order: [...DEFAULT_ORDER],
  units: 'ft',
  temp: 'F',
  wind: 'mph',
  clock: '12',
  view: 'curve',
  range: 1,
  hl: 'beach',
  thr: 2,
  shade: true,
  show: 'low',
  weekShow: 'low',
});
const CHOICES = {
  more: [true, false],
  units: ['ft', 'm'],
  temp: ['F', 'C'],
  wind: ['mph', 'kn'],
  clock: ['12', '24'],
  view: ['curve', 'bars'],
  range: [1, 3, 7],
  hl: ['beach', 'none', 'high', 'low', 'above', 'fast'],
  shade: [true, false],
  show: ['high', 'low'],
  weekShow: ['high', 'low'],
};

const isStation = (s) =>
  s && /^\w{5,10}$/.test(s.id) && typeof s.name === 'string' && Number.isFinite(s.lat) && Number.isFinite(s.lng);

/** Read saved settings, dropping anything damaged or from an older version. */
export function cleanSettings(v) {
  const o = defaults();
  if (!v || typeof v !== 'object') return o;
  if (isStation(v.station)) {
    o.picked = v.picked !== false;
    if (o.picked) o.station = v.station;
  }
  if (Array.isArray(v.favs)) o.favs = v.favs.filter(isStation);
  if (Array.isArray(v.order)) o.order = [...new Set(v.order)].filter((k) => Object.hasOwn(WIDGETS, k));
  for (const k in CHOICES) if (CHOICES[k].includes(v[k])) o[k] = v[k];
  // The app saves every setting, even ones nobody touched, so a new default needs a one-time switch for older saves.
  const version = v.version || 1;
  if (version < 2) o.show = 'low';
  if (version < 3) o.wind = 'mph';
  if (version < 4) {
    if (o.hl === 'none') o.hl = 'beach';
  }
  // Someone who arranged their own cards keeps them. Everyone else gets the new, shorter list.
  if (version < 5 && [ORDER_V3, ORDER_V4].some((old) => old.join() === o.order.join())) o.order = [...DEFAULT_ORDER];
  o.order = o.order.filter((k) => !PINNED.includes(k));
  if (Number.isFinite(v.thr)) o.thr = v.thr;
  return o;
}
export function loadSettings() {
  try {
    return cleanSettings(JSON.parse(localStorage.getItem(SETTINGS)));
  } catch {
    return defaults();
  }
}
/** Returns false when the browser blocks storage, so the app can say so. */
export function saveSettings(s) {
  const text = JSON.stringify(s);
  try {
    localStorage.setItem(SETTINGS, text);
    return true;
  } catch {
    dropOldest(Infinity);
  }
  try {
    localStorage.setItem(SETTINGS, text);
    return true;
  } catch {
    return false;
  }
}

export function cacheGet(key) {
  try {
    return JSON.parse(localStorage.getItem(CACHE + key));
  } catch {
    return null;
  }
}
export function cacheSet(key, data) {
  const text = JSON.stringify({ at: Date.now(), data });
  for (const keep of [MAX_CACHE, 3]) {
    try {
      dropOldest(null, keep);
      localStorage.setItem(CACHE + key, text);
      return;
    } catch {
      /* full: drop more, then try once again */
    }
  }
}
function dropOldest(all, keep = 0) {
  try {
    const keys = Object.keys(localStorage).filter((k) => k.startsWith(CACHE) && (all || !k.includes('stations')));
    if (keys.length <= keep) return;
    const at = (k) => {
      try {
        return JSON.parse(localStorage.getItem(k)).at || 0;
      } catch {
        return 0;
      }
    };
    keys
      .map((k) => [at(k), k])
      .sort((a, b) => a[0] - b[0])
      .slice(0, keys.length - keep)
      .forEach(([, k]) => localStorage.removeItem(k));
  } catch {
    /* storage blocked */
  }
}
