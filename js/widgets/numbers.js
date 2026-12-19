// The small cards with one big number each.
import { bigNumber } from '../html.js';
import { around, duration, heightAt, solarNoon } from '../lib.js';
import { height, time } from '../format.js';
import { selectedDay, state } from '../state.js';

const UNKNOWN = '\u2013';
const noPrediction = () => bigNumber(UNKNOWN, 'No prediction');

export const nextHigh = () => nextTide(true);
export const nextLow = () => nextTide(false);

function nextTide(wantHigh) {
  const now = Date.now();
  const next = state.data.nowTides.peaks.find((peak) => peak.hi === wantHigh && peak.t > now);
  if (!next) return noPrediction();
  return bigNumber(time(next.t), `${height(next.v)}, in ${duration(next.t - now)}`);
}

export function waterLevel() {
  const { peaks, curve } = state.data.nowTides;
  const now = Date.now();
  const level = heightAt(now, peaks, curve);
  const tides = around(peaks, now);
  if (level === null || !tides) return noPrediction();
  const [, next] = tides;
  return bigNumber(height(level), `${next.hi ? 'Rising' : 'Falling'}, predicted`);
}

export function daylight() {
  const { sunrise, sunset } = selectedDay().sky;
  if (!sunrise || !sunset) return bigNumber(UNKNOWN, 'The sun does not rise and set this day');
  const length = duration(Math.abs(sunset - sunrise))
    .replace(' h', 'h')
    .replace(' min', 'm');
  const lines = [`Sunrise ${time(sunrise)}`];
  if (sunset > sunrise) lines.push(`Sun peak ${time(solarNoon({ sunrise, sunset }))}`);
  lines.push(`Sunset ${time(sunset)}`);
  return bigNumber(length, lines.join('<br>'));
}
