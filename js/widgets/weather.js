// The forecast from the National Weather Service, and the closest water temperature reading.
import { escape, placeName } from '../html.js';
import { icon } from '../icons.js';
import { HOUR, localDate, wxKind } from '../lib.js';
import { shortDay, temperature, time, wind } from '../format.js';
import { settings, state } from '../state.js';

const FORECAST_DAYS = 5;
const FRESH = 1.5 * HOUR;

export function weather() {
  const { wx } = state.data;
  if (!wx) return '<p class="muted">Loading the forecast\u2026</p>';
  if (wx.failed) {
    return `
      <p class="muted">${navigator.onLine ? 'The National Weather Service has no forecast for this station right now.' : 'The weather needs an internet connection.'}</p>
      <div class="list after-text">${waterTemperature()}</div>`;
  }
  const { hourly, daily } = wx.data;
  return `
    <div class="sub">Forecast for ${placeName(settings.station)}</div>
    ${currentWeather(hourly)}
    <table class="days">
      <thead>
        <tr>
          <th scope="col"><span class="sr">Day</span></th><th scope="col"><span class="sr">Sky</span></th>
          <th scope="col">High</th><th scope="col">Low</th><th scope="col">Max wind</th>
        </tr>
      </thead>
      <tbody>${forecastRows(daily)}</tbody>
    </table>
    <div class="list">${waterTemperature()}</div>`;
}

function currentWeather(hourly) {
  const hour = hourly.find((period) => period.end > Date.now());
  if (!hour) return ''; // a saved forecast that has run out
  const speed = wind(hour.wind);
  return `
    <div class="hero current">
      ${icon(wxKind(hour.text, hour.day), 44)}
      <div class="big">${temperature(hour.f)}</div>
      <div class="sub">
        <span class="sky-now">Now, ${escape(hour.text.toLowerCase())}</span><br>
        ${speed === 'Calm' ? 'Calm wind' : `Wind ${speed} from ${escape(hour.dir)}`}
      </div>
    </div>`;
}

/** The weather service lists days and nights separately. Each row joins a day with the night after it. */
function forecastRows(daily) {
  const days = daily.filter((period) => period.day && period.end > Date.now()).slice(0, FORECAST_DAYS);
  return days
    .map((day) => {
      const night = daily.find((period) => !period.day && period.t >= day.t);
      const date = localDate(day.t, state.data.tz);
      const sky = escape(day.text);
      return `
        <tr>
          <th scope="row">${date === state.data.today ? 'Today' : shortDay(date)}</th>
          <td aria-label="${sky}" title="${sky}">${icon(wxKind(day.text), 22)}</td>
          <td><b>${temperature(day.f)}</b></td>
          <td>${night ? temperature(night.f) : '\u2013'}</td>
          <td>${wind(day.wind, escape(day.dir))}</td>
        </tr>`;
    })
    .join('');
}

/** Sensors report every few minutes, but some fall behind. Only a recent reading is called "current". */
function waterTemperature() {
  const { water } = state.data;
  if (!water?.f) return '';
  const fresh = Date.now() - water.t < FRESH;
  const miles = Math.max(1, Math.round(water.mi));
  return `
    <div class="water">
      <span>
        ${fresh ? 'Current' : 'Latest'} water temperature
        <small>Measured at ${time(water.t)} by the closest sensor: ${escape(water.name)}, ${miles} mi away</small>
      </span>
      <b>${temperature(water.f)}</b>
    </div>`;
}
