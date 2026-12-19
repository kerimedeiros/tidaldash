// A row for each day with a dot at the time of every high or low tide.
import { select } from '../html.js';
import { shortDay, time } from '../format.js';
import { settings, state } from '../state.js';

// Distances along a row, in percent of its width.
const NEAR_RIGHT_EDGE = 73;
const LABEL_ROOM = 56;
const LEFT_LABEL_FITS = 30;

export const timeOfDayTitle = () => `Time of day for ${settings.show} tides`;
export const timeOfDayMenu = () =>
  select('show', 'High or low tides', [
    ['low', 'Lows'],
    ['high', 'Highs'],
  ]);

export const timeOfDay = () => `
  <div class="times">
    ${state.data.days.map(row).join('')}
    <div></div><div class="ends"><span>Midnight</span><span>Noon</span><span>Midnight</span></div>
  </div>`;

function row(day) {
  const percentAcross = (t) => ((t - day.start) / (day.end - day.start)) * 100;
  const tides = day.peaks
    .filter((peak) => peak.hi === (settings.show === 'high'))
    .map((peak) => ({ t: peak.t, left: percentAcross(peak.t) }));
  const name = `${shortDay(day.date)} ${+day.date.slice(8)}`;
  return `
    <div class="${day.date === state.date ? 'selected' : ''}">${name}</div>
    <div class="track">${daylight(day.sky, percentAcross)}${tides.map(mark).join('')}</div>`;
}

function daylight({ sunrise, sunset }, percentAcross) {
  if (!sunrise || !sunset || sunset < sunrise) return '';
  const left = percentAcross(sunrise);
  return `<div class="day" style="left:${left}%;width:${percentAcross(sunset) - left}%"></div>`;
}

/** The time goes on the left of its dot near the right edge, or when it would run into the next one. */
function mark({ t, left }, index, tides) {
  const next = tides[index + 1]?.left;
  const nextIsFlipped = next > NEAR_RIGHT_EDGE;
  const wouldCollide = nextIsFlipped && next - left < LABEL_ROOM && left > LEFT_LABEL_FITS;
  const flipped = left > NEAR_RIGHT_EDGE || wouldCollide;
  return `<div class="mark ${flipped ? 'flipped' : ''}" style="left:${left.toFixed(2)}%"><i></i>${time(t)}</div>`;
}
