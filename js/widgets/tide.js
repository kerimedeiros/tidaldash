// The card around the tide chart: a line about the weather, the chart settings, and the chart itself.
import { chart } from '../chart.js';
import { escape, select } from '../html.js';
import { buttonIcon } from '../icons.js';
import { localDate } from '../lib.js';
import { height, longDay, temperature, time, wind } from '../format.js';
import { isToday, selectedDay, settings, state } from '../state.js';

export function tideTitle() {
  if (settings.range > 1) return `Tide over ${settings.range} days`;
  return isToday() ? 'Today\u2019s tide' : `Tide on ${longDay(state.date)}`;
}

export const tideMenu = () => `
  <button class="btn icon" data-act="opts" data-k="opts" aria-expanded="${state.chartOptionsOpen}" aria-label="Chart settings">
    ${buttonIcon('sliders')}
  </button>`;

export const tide = () => `
  <p class="sub conditions">${conditions()}</p>
  ${state.chartOptionsOpen ? chartOptions() : ''}
  <div class="plot" id="plot">${chart()}</div>`;

/** One line about the day on the chart: the weather right now for today, or the forecast for another day. */
function conditions() {
  const day = selectedDay();
  const forecast = state.data.wx?.data;
  const parts = [];
  if (day.date === state.data.today) {
    const current = forecast?.hourly.find((hour) => hour.end > Date.now());
    if (current) parts.push(`now ${temperature(current.f)}`, sky(current), windText(current));
  } else {
    const daytime = forecast?.daily.find((period) => period.day && localDate(period.t, state.data.tz) === day.date);
    if (daytime) parts.push(`high ${temperature(daytime.f)}`, sky(daytime), windText(daytime, 'up to '));
  }
  if (day.sky.sunset) parts.push(`sunset ${time(day.sky.sunset)}`);
  const line = parts.join(', ');
  return line.charAt(0).toUpperCase() + line.slice(1);
}

const sky = (weather) => escape(weather.text.toLowerCase());

function windText(weather, prefix = '') {
  const speed = wind(weather.wind);
  return speed === 'Calm' ? 'calm wind' : `wind ${prefix}${speed}`;
}

const RANGES = [
  [1, '1 day'],
  [3, '3 days'],
  [7, 'Week'],
];
const STYLES = [
  ['curve', 'Curve'],
  ['bars', 'Bars'],
];
const HIGHLIGHTS = [
  ['beach', 'Beachcombing times'],
  ['none', 'Nothing'],
  ['high', '2 hours around high'],
  ['low', '2 hours around low'],
  ['above', 'Above a height'],
  ['fast', 'Fastest moving water'],
];

const chartOptions = () => `
  <div class="chart-opts">
    <label>Show ${select('range', 'Days shown', RANGES)}</label>
    <label>As ${select('view', 'Chart style', STYLES)}</label>
    <label>Highlight ${select('hl', 'Highlight', HIGHLIGHTS)}</label>
    ${settings.hl === 'above' ? heightSlider() : ''}
    <label><input type="checkbox" data-set="shade" data-k="shade" ${settings.shade ? 'checked' : ''}>Shade night</label>
  </div>`;

function heightSlider() {
  const highest = Math.max(1, ...state.data.peaks.map((peak) => peak.v));
  const value = Math.min(settings.thr, highest);
  return `
    <label>
      <input type="range" id="thr" data-k="thr" min="0" max="${highest.toFixed(1)}" step="0.1" value="${value}" aria-label="Height to highlight above">
      <b id="thr-text">${height(settings.thr)}</b>
    </label>`;
}
