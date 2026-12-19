// "Best time to beachcomb": the answer for the selected day, then the next three days.
import { escape } from '../html.js';
import { icon } from '../icons.js';
import { DAY, beachTimes, bestBeachTime, localDate, windMph, wxKind } from '../lib.js';
import { height, longDay, temperature, tideAt, time, timeRange } from '../format.js';
import { isToday, selectedDay, state } from '../state.js';

const UPCOMING_DAYS = 3;
const STRONG_WIND = 20; // mph

export const bestTitle = () => `Best time to beachcomb ${isToday() ? 'today' : `on ${longDay(state.date)}`}`;

export function best() {
  const { answer, detail } = answerFor(selectedDay());
  return `
    <div class="best">
      <div class="big">${answer}</div>
      <p>${detail}</p>
      ${upcomingDays()}
    </div>`;
}

/** The best window on one day that has not finished by `now`, or null. */
const bestWindow = (day, now) => bestBeachTime(beachTimes([day], now, tideAt));

function answerFor(day) {
  const window = bestWindow(day, Date.now());
  if (window) {
    const weather = followsRoughWeather(window) ? ', after rough weather' : '';
    return {
      answer: timeRange(window.start, window.end),
      detail: `Lowest water is ${height(window.lowest)} at ${time(window.lowestAt)}${weather}. Head back before it returns.`,
    };
  }

  const missed = bestWindow(day, 0);
  if (missed) {
    return {
      answer: day.date === state.data.today ? 'Over for today' : 'Already over',
      detail: `It was ${timeRange(missed.start, missed.end)}.`,
    };
  }

  const lows = day.peaks.filter((peak) => !peak.hi).map((peak) => time(peak.t));
  const { sunrise, sunset } = day.sky;
  const lowText = lows.length ? `Low tide is at ${lows.join(' and ')}.` : '';
  const daylightText = sunrise && sunset ? ` Daylight is ${timeRange(sunrise, sunset)}.` : '';
  return { answer: lows.length ? 'Dark at low tide' : 'No low tide this day', detail: lowText + daylightText };
}

const dailyForecast = () => state.data.wx?.data?.daily ?? [];

/** Rough water washes new things ashore, so point out a low tide that follows strong wind or a thunderstorm. */
function followsRoughWeather(window) {
  return dailyForecast().some((period) => {
    const inTheTwoDaysBefore = period.end <= window.start && period.t > window.start - 2 * DAY;
    return inTheTwoDaysBefore && (windMph(period.wind) >= STRONG_WIND || wxKind(period.text) === 'storm');
  });
}

/** The next three days in order. No day is skipped, even a bad one. */
function upcomingDays() {
  const { days, today } = state.data;
  const upcoming = days.filter((day) => day.date > today).slice(0, UPCOMING_DAYS);
  if (!upcoming.length) return '';
  const heading = days[0].date === today ? 'Next 3 days' : `From ${longDay(days[0].date)}`;
  return `
    <table class="days">
      <caption>${heading}</caption>
      <thead>
        <tr><th scope="col">Day</th><th scope="col">Best time</th><th scope="col">Lowest</th><th scope="col">Weather</th></tr>
      </thead>
      <tbody>${upcoming.map(dayRow).join('')}</tbody>
    </table>`;
}

function dayRow(day) {
  const { date } = day;
  const name = longDay(date);
  const window = bestWindow(day, Date.now());
  const forecast = dailyForecast().find((period) => period.day && localDate(period.t, state.data.tz) === date);
  const bestTime = window ? timeRange(window.start, window.end) : '<span class="muted">Dark at low tide</span>';
  return `
    <tr>
      <th scope="row"><button data-day="${date}" data-k="next${date}" aria-pressed="${date === state.date}" aria-label="Show ${name} on the chart">${name}</button></th>
      <td>${bestTime}</td>
      <td>${window ? height(window.lowest) : ''}</td>
      <td>${forecast ? sky(forecast) : ''}</td>
    </tr>`;
}

const sky = ({ text, f }) =>
  `<span class="sky" title="${escape(text)}">${icon(wxKind(text), 20)}${temperature(f)}</span>`;
