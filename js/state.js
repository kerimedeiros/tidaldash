// What the app knows right now. Every other file reads from here.
import { loadSettings } from './store.js';

export const $ = (id) => document.getElementById(id);

/** Choices that are remembered between visits: station, favorites, units and so on. */
export const settings = loadSettings();

/** Things that are forgotten when the page closes. */
export const state = {
  data: { loading: true }, // what was downloaded for this station
  date: null, // the day being looked at, like "2026-12-19"
  editing: false, // true while cards are being rearranged
  chartOptionsOpen: false,
};

export const phone = matchMedia('(max-width: 640px)');
export const computer = matchMedia('(min-width: 900px)');

/** Computers have room for every card. Smaller screens show the rest after a tap on "More details". */
export const showsDetails = () => computer.matches || settings.more;

export const isToday = () => !state.data.today || state.date === state.data.today;

const selectedIndex = (days) =>
  Math.max(
    0,
    days.findIndex((day) => day.date === state.date),
  );
export const selectedDay = () => state.data.days[selectedIndex(state.data.days)];

/** The days on the tide chart: the selected one, and the ones after it if the chart shows more. */
export function chartDays() {
  const { days } = state.data;
  const count = settings.range;
  const first = Math.min(selectedIndex(days), days.length - count);
  return days.slice(first, first + count);
}
