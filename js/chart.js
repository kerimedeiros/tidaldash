// The tide chart: an SVG drawing with HTML labels on top, so the text stays sharp at any width.
import { HOUR, beachTimes, isHighlighted, localDate, ticks } from './lib.js';
import { height, heightScale, shortDay, tideAt, time, withMinus } from './format.js';
import { $, chartDays, phone, settings, state } from './state.js';

// The SVG's own drawing units. The browser stretches them to fit the card.
const WIDTH = 1000;
const HEIGHT = 360;

const CURVE_STEPS_PER_DAY = 120;
const BAR_HOURS = { 1: 1, 3: 2, 7: 4 }; // days shown: hours each bar covers

// How the chart was last drawn, so a finger's position can be turned back into a time.
let scale = null;

export function chart() {
  const days = chartDays();
  scale = makeScale(days);
  const { water, highlight, line } = settings.view === 'bars' ? barPaths(days) : curvePaths(days);
  const marks = heightMarks();
  const gridLines = marks.map(({ feet }) => `M0 ${scale.y(feet)}H${WIDTH}`).join('');
  const peaks = state.data.peaks.filter((peak) => peak.t >= scale.start && peak.t < scale.end);
  return `
    <div class="y">${marks.map(heightLabel).join('')}</div>
    <div class="area" id="area">
      <svg viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="none" role="img" aria-label="${description(peaks)}">
        <path class="night" d="${settings.shade ? nightPath(days) : ''}"/>
        <path class="water ${settings.view}" d="${water}"/>
        <path class="highlight" d="${highlight}"/>
        <path class="grid-lines" d="${gridLines}"/>
        <path class="tide-line" d="${line}"/>
      </svg>
      ${nowMarker()}
      ${peaks.filter(hasLabel).map(peakLabel).join('')}
      <div id="tip" hidden></div>
    </div>
    <div class="x">${settings.range === 1 ? hourLabels() : days.map(dayLabel).join('')}</div>`;
}

const description = (peaks) => {
  const list = peaks.slice(0, 12).map((peak) => `${peak.hi ? 'high' : 'low'} ${time(peak.t)} ${height(peak.v)}`);
  return `Tide heights: ${list.join(', ')}`;
};

/* ---------- where things go ---------- */

/** Turns times and heights into positions: x and y for the drawing, left and top for the labels. */
function makeScale(days) {
  const start = days[0].start;
  const end = days.at(-1).end;
  // Use the whole week's tides, so the chart keeps the same scale from day to day.
  const heights = state.data.peaks.map((peak) => peak.v);
  const lowest = Math.min(0, ...heights);
  const highest = Math.max(1, ...heights);
  const tideRange = highest - lowest;
  const margin = tideRange * 0.24; // room for labels above and below the line
  const min = lowest - margin;
  const max = highest + margin;

  const across = (t) => (t - start) / (end - start); // 0 at the left edge, 1 at the right
  const x = (t) => (across(t) * WIDTH).toFixed(1);
  const y = (feet) => (HEIGHT * (1 - (feet - min) / (max - min))).toFixed(1);
  const left = (t) => `${(across(t) * 100).toFixed(2)}%`;
  const top = (feet) => `${((y(feet) / HEIGHT) * 100).toFixed(2)}%`;
  return { start, end, lowest, highest, tideRange, across, x, y, left, top };
}

const position = (t, feet) => `left:${scale.left(t)};top:${scale.top(feet)}`;

/** Text beside a dot goes under it near the top of the chart and over it near the bottom, clear of the other labels. */
function besideDot(t, feet) {
  const sideways = scale.across(t) > 0.7 ? 'calc(-100% - 12px)' : '12px';
  const inTopHalf = feet > (scale.lowest + scale.highest) / 2;
  return `${position(t, feet)};transform:translate(${sideways},${inTopHalf ? '4px' : 'calc(-100% - 4px)'})`;
}

/* ---------- the drawing ---------- */
// SVG paths are instructions for a pen: M = move to, L = line to, H and V = straight across or down, Z = close.

/** Dark blocks before sunrise and after sunset. */
function nightPath(days) {
  const block = (from, to) => `M${scale.x(from)} 0H${scale.x(to)}V${HEIGHT}H${scale.x(from)}Z`;
  return days
    .map(({ start, end, sky: { sunrise, sunset } }) => {
      if (!sunrise || !sunset) return '';
      // In a northern summer the sun can set after midnight, so the dark part is in the middle of the day.
      return sunset <= sunrise ? block(sunset, sunrise) : block(start, sunrise) + block(sunset, end);
    })
    .join('');
}

/** Returns a function that says whether a moment is inside the highlighted part of the chart. */
function highlighter(days) {
  const { peaks, curve } = state.data;
  if (settings.hl !== 'beach') return (t) => isHighlighted(t, settings.hl, peaks, curve, settings.thr);
  const windows = beachTimes(days, 0, tideAt);
  return (t) => windows.some((window) => t >= window.start && t <= window.end);
}

function barPaths(days) {
  const isHighlight = highlighter(days);
  const width = BAR_HOURS[settings.range] * HOUR;
  let water = '';
  let highlight = '';
  for (let t = scale.start; t < scale.end; t += width) {
    const middle = t + width / 2;
    const feet = tideAt(middle);
    if (feet === null) continue;
    const left = scale.x(t + width * 0.1);
    const right = scale.x(t + width * 0.9);
    const bar = `M${left} ${HEIGHT}V${scale.y(feet)}H${right}V${HEIGHT}Z`;
    if (isHighlight(middle)) highlight += bar;
    else water += bar;
  }
  return { water, highlight, line: '' };
}

function curvePaths(days) {
  const isHighlight = highlighter(days);
  const points = curvePoints();
  if (!points.length) return { water: '', highlight: '', line: '' };

  // Neighboring highlighted points are grouped into runs, and each run becomes its own filled shape.
  const runs = [];
  let run = null;
  for (const point of points) {
    if (!isHighlight(point.t)) {
      run = null;
      continue;
    }
    if (!run) {
      run = [];
      runs.push(run);
    }
    run.push(point);
  }
  return {
    water: filledShape(points),
    highlight: runs.map(filledShape).join(''),
    line: `M${through(points)}`,
  };
}

function curvePoints() {
  const steps = CURVE_STEPS_PER_DAY * settings.range;
  const points = [];
  for (let step = 0; step <= steps; step++) {
    const t = scale.start + ((scale.end - scale.start) * step) / steps;
    const feet = tideAt(t);
    if (feet !== null) points.push({ t, x: scale.x(t), y: scale.y(feet) });
  }
  return points;
}

const through = (points) => points.map(({ x, y }) => `${x} ${y}`).join('L');

/** The area between the curve and the bottom of the chart. */
const filledShape = (points) => `M${points[0].x} ${HEIGHT}L${through(points)}V${HEIGHT}Z`;

/* ---------- the labels ---------- */

/** Marks up the side, at round numbers in the chosen unit. */
function heightMarks() {
  const perFoot = heightScale();
  const from = scale.lowest * perFoot;
  const to = (scale.highest + scale.tideRange * 0.1) * perFoot;
  return ticks(from, to, settings.units).map((value) => ({ value, feet: value / perFoot }));
}

const heightLabel = ({ value, feet }) =>
  `<span class="lab" style="top:${scale.top(feet)}">${withMinus(value)} ${settings.units}</span>`;

/** Every high and low on one day, only highs on three, and none when the labels would not fit. */
function hasLabel(peak) {
  if (settings.range === 1) return true;
  return settings.range === 3 && !phone.matches && peak.hi;
}

/** Highs get their label above the line, lows below it. */
function peakLabel(peak) {
  const vertical = peak.hi ? 'calc(-100% - 8px)' : '8px';
  const style = `${position(peak.t, peak.v)};transform:translate(${centerShift(scale.across(peak.t))},${vertical})`;
  return `<div class="lab peak" style="${style}"><b>${time(peak.t)}</b><br>${height(peak.v)}</div>`;
}

/** Labels are centered, except near an edge, where they slide inward so they are not cut off. */
function centerShift(across) {
  const EDGE = 0.09;
  let percent = 50;
  if (across < EDGE) percent = (across / EDGE) * 50;
  if (across > 1 - EDGE) percent = 100 - ((1 - across) / EDGE) * 50;
  return `-${percent.toFixed(0)}%`;
}

function nowMarker() {
  const now = Date.now();
  if (now < scale.start || now >= scale.end) return '';
  const left = `left:${scale.left(now)}`;
  const feet = tideAt(now);
  const nearRightEdge = scale.across(now) > 0.85;
  return `
    <div class="now" style="${left}"></div>
    <span class="lab now-label ${nearRightEdge ? 'flipped' : ''}" style="${left}">Now</span>
    ${feet === null ? '' : nowDot(now, feet)}`;
}

const nowDot = (now, feet) => `
  <div class="dot" style="${position(now, feet)}"></div>
  <b class="now-height" style="${besideDot(now, feet)}">${height(feet)}</b>`;

function hourLabels() {
  const gap = phone.matches ? 6 : 3;
  let labels = '';
  for (let hour = gap; hour < 24; hour += gap) {
    const t = scale.start + hour * HOUR;
    const text = settings.clock === '24' ? time(t) : time(t).replace(':00', '');
    labels += `<span class="lab" style="left:${scale.left(t)}">${text}</span>`;
  }
  return labels;
}

function dayLabel({ date, start, end }) {
  const tight = phone.matches && settings.range === 7;
  const text = tight ? shortDay(date) : `${shortDay(date)} ${+date.slice(8)}`;
  return `<span class="lab" style="left:${scale.left((start + end) / 2)}">${text}</span>`;
}

/* ---------- reading the chart with a mouse or finger ---------- */

export function setupChart() {
  // The chart is replaced on every redraw, so these listen on the box around it, which stays.
  $('top').addEventListener('pointermove', showTip);
  $('top').addEventListener('pointerdown', showTip);
  $('top').addEventListener('pointerout', (event) => {
    const leftChart = isOnChart(event.target) && !isOnChart(event.relatedTarget);
    if (leftChart && event.pointerType === 'mouse') hideTip();
  });
  // A finger "leaves" the chart the moment it lifts, so after a tap the reading stays until you tap elsewhere.
  document.addEventListener('pointerdown', (event) => {
    if (!isOnChart(event.target)) hideTip();
  });
}

const isOnChart = (element) => Boolean(element?.closest?.('#area'));

export const isReadingChart = () => $('tip')?.hidden === false;

function hideTip() {
  if ($('tip')) $('tip').hidden = true;
}

function showTip(event) {
  if (!isOnChart(event.target) || !scale) return;
  const box = $('area').getBoundingClientRect();
  const across = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
  const t = scale.start + across * (scale.end - scale.start);
  const feet = tideAt(t);
  if (feet === null) return;
  const day = settings.range > 1 ? `${shortDay(localDate(t, state.data.tz))} ` : '';
  $('tip').hidden = false;
  $('tip').innerHTML = `
    <div class="dot" style="${position(t, feet)}"></div>
    <div class="tip" style="${besideDot(t, feet)}">${day}${time(t)}<br><b>${height(feet)}</b></div>`;
}
