import { localDate, moonPath } from '../lib.js';
import { longDay, time } from '../format.js';
import { selectedDay, settings, state } from '../state.js';

const RADIUS = 47;

export function moon() {
  const { sky } = selectedDay();
  return `
    <div class="hero">
      ${picture(sky.angle)}
      <div><div class="moon-phase">${sky.phase}</div><div class="muted">${sky.lit}% lit</div></div>
    </div>
    <div class="list">
      ${row('Rises', timeOrNever(sky.moonrise))}
      ${row('Sets', timeOrNever(sky.moonset))}
      ${row('Next full moon', dateOfNext('Full moon'))}
      ${row('Next new moon', dateOfNext('New moon'))}
    </div>`;
}

/** South of the equator the moon looks upside down. */
function picture(angle) {
  const turn = settings.station.lat < 0 ? 'transform="rotate(180)"' : '';
  return `
    <svg class="moon" width="84" height="84" viewBox="-50 -50 100 100" aria-hidden="true">
      <circle class="moon-dark" r="${RADIUS}"/>
      <path class="moon-lit" d="${moonPath(angle, RADIUS)}" ${turn}/>
    </svg>`;
}

const row = (label, value) => `<div><span class="muted">${label}</span><b>${value}</b></div>`;
const timeOrNever = (t) => (t ? time(t) : 'Not this day');

function dateOfNext(name) {
  const phase = state.data.phases.find((item) => item.name === name);
  return longDay(localDate(phase.t, state.data.tz));
}
