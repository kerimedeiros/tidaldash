// The station picker: type a name, choose a state, or tap the location button.
import { pickStation } from './actions.js';
import { stations as downloadStations } from './api.js';
import { escape, placeName } from './html.js';
import { STATES, alsoNearby, nearestStations, searchStations } from './lib.js';
import { $ } from './state.js';

const MAX_RESULTS = 60;
const FEW_RESULTS = 4; // this many or fewer, and nearby stations are suggested too
const LIST_FAILED = 'Couldn\u2019t load the station list. Check your connection and try again.';

// Every station on screen, in order, so a tap on row 7 can be turned back into a station.
let shown = [];

export function setupStations() {
  const states = Object.entries(STATES).map(([code, name]) => `<option value="${code}">${name}</option>`);
  $('station-state').innerHTML = `
    <option value="">All states</option>
    ${states.join('')}
    <option value="other">Other or not listed</option>`;
  $('open-stations').onclick = openPicker;
  $('station-search').oninput = search;
  $('station-state').onchange = search;
  $('station-results').onclick = chooseRow;
}

function openPicker() {
  showDialog();
  showMessage('Loading stations\u2026');
  search();
}

function showDialog() {
  $('station-search').value = '';
  $('station-state').value = '';
  $('stations').showModal();
}

function chooseRow(event) {
  const row = event.target.closest('[data-i]');
  if (!row) return;
  const { miles, ...station } = shown[row.dataset.i]; // the distance is not part of the station, so it is not saved
  $('stations').close();
  pickStation(station);
}

/* ---------- results ---------- */

const showMessage = (message) => showResults([], message);

function showResults(stations, message = '', nearbyGroups = []) {
  shown = [];
  const main = stations.map(resultRow);
  const nearby = nearbyGroups.map(
    ({ match, near }) => `<h3>Also near ${placeName(match)}</h3>${near.map(resultRow).join('')}`,
  );
  $('station-results').innerHTML = [message && `<p class="muted">${message}</p>`, ...main, ...nearby].join('');
}

function resultRow(station) {
  const index = shown.push(station) - 1;
  const { name, state, miles } = station;
  const detail = miles === undefined ? escape(state) : `${miles.toFixed(miles < 10 ? 1 : 0)} mi`;
  return `<button data-i="${index}"><span>${escape(name)}</span><span class="muted">${detail}</span></button>`;
}

/* ---------- search ---------- */

async function search() {
  const query = $('station-search').value.trim();
  const state = $('station-state').value;
  let all;
  try {
    all = await downloadStations();
  } catch {
    return showMessage(LIST_FAILED);
  }
  const typedMore = query !== $('station-search').value.trim() || state !== $('station-state').value;
  if (typedMore) return;

  if (!query && !state) return showMessage('Type a name, or choose a state to see all its stations.');
  const pool = state ? all.filter((station) => (station.state || 'other') === state) : all;
  if (!query) {
    const byName = [...pool].sort((a, b) => a.name.localeCompare(b.name));
    return showResults(byName, `${pool.length} stations`);
  }

  const matches = searchStations(pool, query);
  if (!matches.length) {
    return showMessage(
      state
        ? 'No match in this state. Try another spelling, or choose all states.'
        : 'No station matches. Try a nearby town or harbor.',
    );
  }
  const tooMany = `Showing ${MAX_RESULTS} of ${matches.length}. Type more to narrow it down.`;
  showResults(
    matches.slice(0, MAX_RESULTS),
    matches.length > MAX_RESULTS ? tooMany : '',
    matches.length <= FEW_RESULTS ? alsoNearby(matches, all) : [],
  );
}

/* ---------- near me ---------- */

/** Runs only when someone taps a location button. The browser then shows its own Allow or Block question. */
export function findNearMe() {
  if (!$('stations').open) showDialog();
  if (!isSecureContext || !navigator.geolocation) {
    return showMessage('Browsers only share location with secure (https) sites. Search by name or state instead.');
  }
  showMessage('Finding stations near you\u2026');

  // If they close the box or start typing while we wait, leave them alone.
  const typed = $('station-search').value;
  const movedOn = () => !$('stations').open || $('station-search').value !== typed;

  // The position lives only inside this function. It is not stored in settings and not sent anywhere.
  const onFound = async ({ coords }) => {
    try {
      const all = await downloadStations();
      const here = { lat: coords.latitude, lng: coords.longitude };
      if (!movedOn()) showResults(nearestStations(here, all), 'Closest to you');
    } catch {
      if (!movedOn()) showMessage(LIST_FAILED);
    }
  };
  const onFailed = async (error) => {
    const message = await whyNoLocation(error);
    if (!movedOn()) showMessage(message);
  };
  navigator.geolocation.getCurrentPosition(onFound, onFailed, { timeout: 15_000, maximumAge: 600_000 });
}

/** Works out what went wrong, so the message says what to do about it. */
async function whyNoLocation(error) {
  const refused = error.code === 1;
  if (!refused) {
    return 'Your device couldn\u2019t find its location. Check that location is turned on for this browser in your computer or phone settings, or search by name or state.';
  }
  if (document.featurePolicy?.allowsFeature('geolocation') === false) {
    return 'This copy of TidalDash was started with location turned off. Stop it, run npm start again, then reload this page.';
  }
  const permission = await navigator.permissions?.query({ name: 'geolocation' }).catch(() => null);
  if (permission?.state === 'denied') {
    return 'Your browser is blocking location for this site. To change that, open the site settings beside the web address, allow Location, then reload. You can also search by name or state.';
  }
  return 'Location wasn\u2019t shared. Try again, or search by name or state.';
}
