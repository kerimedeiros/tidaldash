// A bar for each day's lowest or highest tide.
import { select } from '../html.js';
import { height, heightNumber, longDay, shortDay } from '../format.js';
import { settings, state } from '../state.js';

const showsLows = () => settings.weekShow === 'low';

export const weekTitle = () => `${showsLows() ? 'Lowest' : 'Highest'} tide each day`;
export const weekMenu = () =>
  select('weekShow', 'High or low tides', [
    ['low', 'Lows'],
    ['high', 'Highs'],
  ]);

export function week() {
  const pick = showsLows() ? Math.min : Math.max;
  const heights = state.data.days.map((day) => (day.peaks.length ? pick(...day.peaks.map((peak) => peak.v)) : null));

  // Low tides can be below zero, so bars grow up or down from a zero line.
  // The scale covers at least 1 ft, so tiny tides stay tiny.
  const bottom = Math.min(0, ...heights);
  const top = Math.max(0, ...heights);
  const scale = { bottom, size: Math.max(1, top - bottom) };
  const goesBelow = bottom < 0;
  return `
    <div class="bars ${goesBelow ? 'below' : ''}">${state.data.days.map((day, i) => bar(day, i, heights[i], scale)).join('')}</div>
    ${showsLows() && goesBelow ? '<p class="note">Below 0 means lower than the average daily low tide.</p>' : ''}`;
}

function bar(day, index, tideHeight, scale) {
  const percentUp = (value) => ((value - scale.bottom) / scale.size) * 100;
  const start = percentUp(Math.min(0, tideHeight));
  const length = (Math.abs(tideHeight) / scale.size) * 100;
  const below = tideHeight < 0;
  const known = tideHeight !== null;
  // The number sits past the end of the bar: under it when it hangs down, over it when it stands up.
  const numberAt = below ? `top:${(100 - start).toFixed(1)}%` : `bottom:${(start + length).toFixed(1)}%`;
  const fill = `<i class="${below ? 'neg' : ''}" style="bottom:${start.toFixed(1)}%;height:${length.toFixed(1)}%"></i>`;
  const label = `${longDay(day.date)}, ${showsLows() ? 'lowest' : 'highest'} tide ${known ? height(tideHeight) : 'unknown'}`;
  return `
    <button data-day="${day.date}" data-k="day${index}" aria-pressed="${day.date === state.date}" aria-label="${label}">
      <span class="col">
        <u style="bottom:${percentUp(0).toFixed(1)}%"></u>
        ${known ? fill : ''}
        <b style="${numberAt}">${known ? heightNumber(tideHeight) : '\u2013'}</b>
      </span>
      ${shortDay(day.date)}
    </button>`;
}
