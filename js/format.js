// Turns plain numbers into the text people read, in the units they chose.
import { clock, fmtDate, heightAt, localDate, windMph } from './lib.js';
import { settings, state } from './state.js';

const METERS_PER_FOOT = 0.3048;
const KNOTS_PER_MPH = 0.869;
const MINUS = '\u2212';

/** Tide heights arrive in feet. Multiply by this to get the chosen unit. */
export const heightScale = () => (settings.units === 'm' ? METERS_PER_FOOT : 1);

export const withMinus = (text) => String(text).replace('-', MINUS);

/** 9.04 becomes "9.0". A tiny negative becomes "0.0", not "-0.0". */
export function heightNumber(feet) {
  const digits = settings.units === 'm' ? 2 : 1;
  const text = (feet * heightScale()).toFixed(digits);
  return withMinus(text.replace(/^-(0\.0+)$/, '$1'));
}

export const height = (feet) => `${heightNumber(feet)} ${settings.units}`;

export const time = (t) => clock(t, state.data.tz, settings.clock === '24');

/** "1:20 to 4:17 PM" when both are PM, otherwise "10:30 AM to 1:30 PM" */
export function timeRange(start, end) {
  const from = time(start);
  const to = time(end);
  const sameHalf = from.slice(-2) === to.slice(-2);
  return `${sameHalf ? from.replace(/ [AP]M$/, '') : from} to ${to}`;
}

export const shortDay = (date) => fmtDate(date, { weekday: 'short' });
export const longDay = (date) => fmtDate(date, { weekday: 'short', month: 'short', day: 'numeric' });

/** Always names the date unless it is today: "until Sat" could mean a week from now. */
export function dateAndTime(t) {
  const date = localDate(t, state.data.tz);
  return date === state.data.today ? `${time(t)} today` : `${longDay(date)}, ${time(t)}`;
}

export function temperature(fahrenheit) {
  const degrees = settings.temp === 'C' ? (fahrenheit - 32) / 1.8 : fahrenheit;
  return `${Math.round(degrees)}\u00b0`;
}

/** Turns the forecast's "2 to 6 mph" into one number in the chosen unit. */
export function wind(text, direction = '') {
  const mph = windMph(text);
  if (!mph) return 'Calm';
  const speed = settings.wind === 'kn' ? mph * KNOTS_PER_MPH : mph;
  return `${Math.round(speed)} ${settings.wind} ${direction}`.trim();
}

/** The predicted tide height at any moment. */
export const tideAt = (t) => heightAt(t, state.data.peaks, state.data.curve);
