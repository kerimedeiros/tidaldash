// Downloads everything for the chosen station, then redraws.
import * as api from './api.js';
import { addDays, dayStart, localDate, nextPhases, skyFor, DAY } from './lib.js';
import { render } from './render.js';
import { settings, state } from './state.js';

const DAYS_SHOWN = 7;

// Each load gets a number. If a newer one has started, older answers are for a station you already left.
let latest = 0;

export async function load() {
  const id = ++latest;
  const { station } = settings;
  const outdated = () => id !== latest;
  state.data = { loading: true };
  render();

  const { tz, guessed } = await api.timeZone(station);
  if (outdated()) return;
  const today = localDate(Date.now(), tz);
  state.date ??= today;
  const days = makeDays(station, tz, today);
  const data = { tz, guessed, today, days, phases: nextPhases(window.Astronomy, Date.now()) };
  try {
    Object.assign(data, await loadTides(station, data));
  } catch (error) {
    data.error = error.message;
  }
  if (outdated()) return;
  state.data = data;
  render();

  // Weather is slower and less important, so it arrives after the tides are already on screen.
  loadConditions(id);
}

/** Download the weather again without touching the tides. If that fails, the old weather stays. */
export const refreshConditions = () => loadConditions(latest, { keepOld: true });

/** Seven days from today, or from the chosen date if it is further away. */
function makeDays(station, tz, today) {
  const daysAhead = (Date.parse(state.date) - Date.parse(today)) / DAY;
  const first = daysAhead >= 0 && daysAhead < DAYS_SHOWN ? today : state.date;
  return Array.from({ length: DAYS_SHOWN }, (_, i) => {
    const date = addDays(first, i);
    const start = dayStart(date, tz);
    const end = dayStart(addDays(date, 1), tz);
    return { date, start, end, peaks: [], sky: skyFor(window.Astronomy, station.lat, station.lng, start, end) };
  });
}

async function loadTides(station, { days, today, tz }) {
  // "Now" and the week on screen can be far apart, so they may need separate downloads.
  const showsToday = days[0].date === today;
  const [week, current] = await Promise.all([
    api.tides(station, days[0].start),
    showsToday ? null : api.tides(station, dayStart(today, tz)),
  ]);
  for (const day of days) day.peaks = week.peaks.filter((peak) => peak.t >= day.start && peak.t < day.end);
  return {
    peaks: week.peaks,
    curve: week.curve,
    nowTides: current ?? week,
    savedAt: week.stale ? week.at : null,
  };
}

function loadConditions(id, { keepOld = false } = {}) {
  const { station } = settings;
  const downloads = { wx: api.weather(station), water: api.waterTemp(station), alerts: api.alerts(station) };
  for (const [key, download] of Object.entries(downloads)) {
    const show = (value) => {
      if (id !== latest) return;
      state.data[key] = value;
      render();
    };
    download.then(show).catch(() => {
      if (!keepOld) show({ failed: true });
    });
  }
}
