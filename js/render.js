// Puts everything on the page. Data flows one way: something changes, then render() redraws.
import { alertBox } from './alerts.js';
import { escape, placeName } from './html.js';
import { buttonIcon, icon } from './icons.js';
import { fmtDate } from './lib.js';
import { dateAndTime, longDay } from './format.js';
import { $, computer, isToday, settings, showsDetails, state } from './state.js';
import { PINNED, WIDGETS, saveSettings } from './store.js';
import { widgets } from './widgets/index.js';

export function render() {
  const saved = saveSettings(settings);
  renderControls();
  renderFavorites();
  renderNotices(saved);
  renderEditBar();
  renderCards();
  $('footer').textContent =
    `Tide predictions from NOAA station ${settings.station.id}, above mean lower low water. ` +
    'They leave out wind and storms. Not for navigation.';
}

function renderControls() {
  const { station, favs, more } = settings;
  const { date, data, editing } = state;
  const isFavorite = favs.some((favorite) => favorite.id === station.id);
  $('open-stations').innerHTML = `<span>${placeName(station)}</span>${buttonIcon('chevronDown')}`;
  $('star').innerHTML = buttonIcon('star');
  $('star').setAttribute('aria-pressed', isFavorite);
  $('star').setAttribute('aria-label', isFavorite ? 'Remove from favorites' : 'Add to favorites');

  if (date) {
    $('date').value = date;
    $('date-label').textContent =
      date === data.today ? `Today, ${fmtDate(date, { month: 'short', day: 'numeric' })}` : longDay(date);
  }
  $('today').hidden = isToday();

  $('edit').textContent = editing ? 'Done' : 'Edit';
  $('edit').setAttribute('aria-pressed', editing);
  $('edit').hidden = !showsDetails();
  $('more').textContent = more ? 'Fewer details' : 'More details';
  $('more').setAttribute('aria-expanded', more);
  $('more').hidden = computer.matches;
}

function renderFavorites() {
  const { station, favs } = settings;
  const button = ({ id, name }) => {
    const shortName = escape(name.split(',')[0]);
    return `<button class="fav" data-fav="${escape(id)}" aria-pressed="${id === station.id}">${shortName}</button>`;
  };
  $('favs').innerHTML = favs.map(button).join('');
  $('favs').hidden = !favs.length;
}

let lastNotices = '';
function renderNotices(saved) {
  const { data } = state;
  const notice = (text) => `<div class="notice">${text}</div>`;
  const notices = [];
  if (!settings.picked) notices.push(exampleNotice());
  if (data.error) {
    notices.push(
      notice(`Couldn\u2019t load tides: ${escape(data.error)}. Check your connection or choose another station.
      <button class="btn" data-act="retry">Try again</button>`),
    );
  }
  const connection = connectionMessage(data);
  if (connection) notices.push(notice(connection));
  if (data.guessed) {
    notices.push(
      notice('The station\u2019s time zone could not be looked up, so times are estimated and may be an hour off.'),
    );
  }
  if (!saved) {
    notices.push(notice('This browser is blocking storage, so favorites and settings won\u2019t be remembered.'));
  }
  if (Array.isArray(data.alerts)) notices.push(alertBox(data.alerts));

  // Only redraw when something changed, so an alert someone opened stays open.
  const html = notices.join('');
  if (html === lastNotices) return;
  $('notices').innerHTML = html;
  lastNotices = html;
}

/** Saved tides and weather can look live, so say plainly when they are not. */
function connectionMessage({ error, savedAt, wx }) {
  const offline = !navigator.onLine;
  if (!offline && !savedAt && !wx?.stale) return '';
  const weather = wx?.at ? ` The weather was saved ${dateAndTime(wx.at)}, so it may have changed.` : '';
  return `<span><b>${offline ? 'You\u2019re offline.' : 'Can\u2019t get the latest data.'}</b>
    ${error ? '' : 'Tide times are saved predictions.'}${weather} New weather alerts won\u2019t show.</span>`;
}

const exampleNotice = () => `
  <div class="notice example">
    <span>Showing <b>${placeName(settings.station)}</b> as an example.</span>
    <span class="row">
      <button class="btn primary" data-act="choose">Choose yours</button>
      <button class="btn" data-act="locate">Near me</button>
    </span>
  </div>`;

function renderEditBar() {
  const unused = Object.keys(WIDGETS).filter((id) => !settings.order.includes(id) && !PINNED.includes(id));
  const addButton = (id) => `<button class="btn" data-add="${id}">Add ${WIDGETS[id].toLowerCase()}</button>`;
  document.body.classList.toggle('editing', state.editing);
  $('edit-bar').hidden = !state.editing;
  $('edit-bar').innerHTML = `
    <span>Drag <b>\u2261</b> to rearrange.</span>
    ${unused.map(addButton).join('')}
    <button class="btn" data-act="reset">Reset layout</button>`;
}

function renderCards() {
  // Redrawing replaces the buttons, so put keyboard focus back where it was.
  const focused = document.activeElement?.dataset?.k;
  const empty = '<p class="muted empty">No widgets yet. Choose Edit to add some.</p>';
  $('top').innerHTML = PINNED.map(card).join('');
  $('details').hidden = !showsDetails();
  $('grid').innerHTML = showsDetails() ? settings.order.map(card).join('') || empty : '';
  if (focused) document.querySelector(`[data-k="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
}

function card(id) {
  const widget = widgets[id];
  const { data, editing } = state;
  const title = widget.title?.() ?? WIDGETS[id];
  const canMove = editing && !PINNED.includes(id);
  const ready = !data.loading && !data.error;
  return `
    <section class="card ${widget.size ?? 'm'}" data-id="${id}" aria-label="${title}">
      <div class="card-head">
        ${widget.icon ? icon(widget.icon, 20) : ''}
        <h2>${title}</h2>
        ${ready && !canMove ? (widget.menu?.() ?? '') : ''}
        ${canMove ? moveButtons(id, title) : ''}
      </div>
      ${cardBody(widget)}
    </section>`;
}

function cardBody(widget) {
  const { data } = state;
  if (data.loading) return '<p class="muted">Loading\u2026</p>';
  if (data.error && !widget.worksWithoutTides) return '<p class="muted">No tide data</p>';
  return widget.draw();
}

const moveButtons = (id, title) => `
  <div class="card-tools">
    <button class="btn icon handle" data-k="grip-${id}" aria-label="Move ${title}. Drag, or press the arrow keys.">${buttonIcon('grip')}</button>
    <button class="btn icon" data-remove="${id}" aria-label="Remove ${title}">${buttonIcon('cross')}</button>
  </div>`;
