// Start here. This file connects taps and keys to actions, then loads the first station.
import { changeSettings, goToDate, pickStation, toggleFavorite } from './actions.js';
import { chart, setupChart } from './chart.js';
import { setupFreshness } from './freshness.js';
import { height } from './format.js';
import { addDays } from './lib.js';
import { load } from './load.js';
import { setupRearranging } from './rearrange.js';
import { render } from './render.js';
import { setupSettings } from './settings.js';
import { $, computer, phone, settings, showsDetails, state } from './state.js';
import { findNearMe, setupStations } from './stations.js';
import { DEFAULT_ORDER, saveSettings } from './store.js';

/* ---------- buttons that are always on the page ---------- */

$('star').onclick = toggleFavorite;
$('prev-day').onclick = () => state.date && goToDate(addDays(state.date, -1));
$('next-day').onclick = () => state.date && goToDate(addDays(state.date, 1));
$('today').onclick = () => goToDate(state.data.today);
$('date').onchange = (event) => {
  const date = event.target.value;
  if (/^\d{4}-\d\d-\d\d$/.test(date)) goToDate(date);
};
$('date').onclick = (event) => {
  try {
    event.target.showPicker();
  } catch {
    // This browser opens its date picker by itself.
  }
};
$('favs').onclick = (event) => {
  const id = event.target.closest('[data-fav]')?.dataset.fav;
  const favorite = settings.favs.find((station) => station.id === id);
  if (favorite && id !== settings.station.id) pickStation(favorite);
};
$('more').onclick = () => {
  state.editing = false;
  changeSettings({ more: !settings.more });
};
$('edit').onclick = () => {
  state.editing = !state.editing;
  render();
};

/* ---------- buttons and menus inside cards ---------- */
// Cards are replaced on every redraw, so one listener on the page handles all of them.

const actions = {
  choose: () => $('open-stations').click(),
  locate: findNearMe,
  retry: load,
  reset: () => changeSettings({ order: [...DEFAULT_ORDER] }),
  opts: () => {
    state.chartOptionsOpen = !state.chartOptionsOpen;
    render();
  },
};

document.addEventListener('click', (event) => {
  const { day, remove, add, act } = event.target.closest('button')?.dataset ?? {};
  if (day) goToDate(day);
  else if (remove) changeSettings({ order: settings.order.filter((id) => id !== remove) });
  else if (add) changeSettings({ order: [...settings.order, add] });
  else if (act) actions[act]();
});

// Any menu or checkbox with data-set="name" changes the setting with that name.
document.addEventListener('change', ({ target }) => {
  const key = target.dataset?.set;
  if (!key) return;
  const isNumber = typeof settings[key] === 'number';
  const value = target.type === 'checkbox' ? target.checked : isNumber ? Number(target.value) : target.value;
  changeSettings({ [key]: value });
});

// The height slider redraws only the chart, because replacing the slider would stop it mid-drag.
document.addEventListener('input', ({ target }) => {
  if (target.id !== 'thr') return;
  settings.thr = Number(target.value);
  $('thr-text').textContent = height(settings.thr);
  $('plot').innerHTML = chart();
  saveSettings(settings);
});

/* ---------- when the window changes size ---------- */

phone.addEventListener('change', render);
computer.addEventListener('change', () => {
  if (!showsDetails()) state.editing = false;
  render();
});

/* ---------- start ---------- */

setupChart();
setupRearranging();
setupStations();
setupSettings();
setupFreshness();
load();

// The service worker lets the app open with no signal. Browsers allow it on https and localhost only.
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
