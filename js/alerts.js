// Official weather alerts, shown above the cards.
import { escape } from './html.js';
import { buttonIcon, icon } from './icons.js';
import { alertLevel, alertParts, localDate, sortAlerts } from './lib.js';
import { longDay, time } from './format.js';
import { settings, state } from './state.js';

// <details> is the browser's own open-and-close box, so it needs no code and works with a keyboard.
export function alertBox(alerts) {
  if (!alerts.length) return '';
  return `<div class="alerts">${sortAlerts(alerts, Date.now()).map(alertRow).join('')}</div>`;
}

function alertRow(alert) {
  return `
    <details class="level${alertLevel(alert.event)}">
      <summary>
        ${icon('warn', 22)}
        <span><b>${escape(alert.event)}</b> <span>${whenLine(alert)}</span></span>
        ${buttonIcon('chevronDown', 'class="chev" width="16" height="16"')}
      </summary>
      <div>${[...alertText(alert), forecastLink()].join('')}</div>
    </details>`;
}

const notStarted = (alert) => alert.start > Date.now();

function whenLine(alert) {
  if (notStarted(alert)) return `Starts ${stamp(alert.start)}`;
  return alert.end ? `Until ${stamp(alert.end)}` : 'In effect now';
}

/** Always names the date unless it is today: "until Sat" could mean a week from now. */
function stamp(t) {
  const date = localDate(t, state.data.tz);
  return date === state.data.today ? `${time(t)} today` : `${longDay(date)}, ${time(t)}`;
}

function alertText(alert) {
  const paragraph = (label, text) => `<p>${label ? `<b>${label}</b> ` : ''}${text}</p>`;
  const lines = alertParts(alert.text).map((part) => paragraph(escape(part.label ?? ''), escape(part.body)));
  if (notStarted(alert) && alert.end) lines.unshift(paragraph('Ends', stamp(alert.end)));
  if (alert.advice) {
    const advice = alertParts(alert.advice).map((part) => part.body);
    lines.push(paragraph('What to do', escape(advice.join(' '))));
  }
  return lines;
}

function forecastLink() {
  const { lat, lng } = settings.station;
  const url = `https://forecast.weather.gov/MapClick.php?lat=${+lat.toFixed(4)}&lon=${+lng.toFixed(4)}`;
  return `<p><a href="${url}" target="_blank" rel="noopener">See this on weather.gov</a></p>`;
}
