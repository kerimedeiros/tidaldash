// The things a person can do. Each one updates what the app knows, then redraws.
import { load } from './load.js';
import { render } from './render.js';
import { settings, state } from './state.js';

export function changeSettings(changes) {
  Object.assign(settings, changes);
  render();
}

export function goToDate(date) {
  state.date = date;
  const alreadyLoaded = state.data.days?.some((day) => day.date === date);
  if (alreadyLoaded) render();
  else load();
}

export function pickStation(station) {
  settings.station = station;
  settings.picked = true;
  load();
}

export function toggleFavorite() {
  const { station, favs } = settings;
  const others = favs.filter((favorite) => favorite.id !== station.id);
  const wasFavorite = others.length < favs.length;
  changeSettings({ picked: true, favs: wasFavorite ? others : [...favs, station] });
}
