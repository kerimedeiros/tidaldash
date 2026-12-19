// A tide clock: high tide at the top, low tide at the bottom, so half a turn is one tide.
import { around } from '../lib.js';
import { time } from '../format.js';
import { state } from '../state.js';

const RIM = 92;
const TICK_START = 84;
const HAND = 46;

/** A point that far from the center, with angle 0 at the top, turning clockwise. */
const pointAt = (angle, distance) =>
  `${(distance * Math.sin(angle)).toFixed(1)} ${(-distance * Math.cos(angle)).toFixed(1)}`;

const TICKS = Array.from({ length: 12 }, (_, i) => {
  const angle = (i * Math.PI) / 6;
  return `M${pointAt(angle, RIM)}L${pointAt(angle, TICK_START)}`;
}).join('');

export function clock() {
  const now = Date.now();
  const tides = around(state.data.nowTides.peaks, now);
  if (!tides) return '<p class="muted">No prediction</p>';
  const [last, next] = tides;
  const progress = (now - last.t) / (next.t - last.t);
  const angle = (last.hi ? 0 : Math.PI) + progress * Math.PI;
  const label = next.hi ? `Rising, next high at ${time(next.t)}` : `Falling, next low at ${time(next.t)}`;
  return `
    <div class="dial">
      <svg viewBox="-110 -110 220 220" role="img" aria-label="${label}">
        <circle class="dial-face" r="${RIM}"/>
        <path class="dial-ticks" d="${TICKS}"/>
        <path class="dial-hand" d="M0 0L${pointAt(angle, HAND)}"/>
        <circle class="dial-pin" r="7"/>
      </svg>
      <b class="dial-high">High</b><b class="dial-low">Low</b>
      <span class="dial-rising">Rising</span><span class="dial-falling">Falling</span>
    </div>`;
}
