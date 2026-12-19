// Keeps the page up to date while it stays open.
import { isReadingChart } from './chart.js';
import { HOUR, MIN, localDate } from './lib.js';
import { load, refreshConditions } from './load.js';
import { isDragging } from './rearrange.js';
import { render } from './render.js';
import { state } from './state.js';

const WEATHER_AGE = HOUR / 2;
let lastDownload = Date.now();

export function setupFreshness() {
  setInterval(update, MIN);
  document.addEventListener('visibilitychange', update);
  addEventListener('online', () => {
    render(); // takes the offline message away
    if (state.data.error || state.data.savedAt) load();
    else if (!state.data.loading) refreshConditions();
  });
  addEventListener('offline', render);
}

/** Every minute: move the "now" line. Every half hour: new weather. At midnight: everything. */
function update() {
  const { data } = state;
  const usingMenu = document.activeElement?.matches('main select, main input');
  if (document.hidden || data.loading || isDragging() || usingMenu) return;

  const newDay = data.tz && localDate(Date.now(), data.tz) !== data.today;
  const weatherIsOld = Date.now() - lastDownload > WEATHER_AGE;
  if (!newDay && !weatherIsOld) {
    if (!isReadingChart()) render();
    return;
  }
  lastDownload = Date.now();
  if (newDay && state.date === data.today) state.date = null; // follow today into tomorrow
  if (newDay || data.error) load();
  else refreshConditions();
}
