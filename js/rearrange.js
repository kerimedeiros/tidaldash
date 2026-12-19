// Moving cards around while editing, by dragging or with the arrow keys.
import { changeSettings } from './actions.js';
import { $, settings } from './state.js';

const EDGE = 90; // how close to the top or bottom of the screen a drag starts scrolling
const SCROLL_SPEED = 9;
const STEPS = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 };

let drag = null;
export const isDragging = () => drag !== null;

// Pointer events cover mouse, touch and pen with the same code.
export function setupRearranging() {
  const grid = $('grid');
  grid.addEventListener('pointerdown', startDrag);
  grid.addEventListener('pointermove', moveDrag);
  grid.addEventListener('pointerup', endDrag);
  grid.addEventListener('pointercancel', endDrag);
  grid.addEventListener('keydown', moveWithKeys);
}

function startDrag(event) {
  const handle = event.target.closest('.handle');
  if (!handle) return;
  event.preventDefault();
  drag = { card: handle.closest('.card'), y: event.clientY, lastOver: null };
  drag.card.classList.add('dragging');
  $('grid').setPointerCapture(event.pointerId);
  scrollNearEdges();
}

function moveDrag(event) {
  if (!drag) return;
  drag.y = event.clientY;
  const over = document.elementFromPoint(event.clientX, event.clientY)?.closest('.card');
  if (over === drag.card) return;
  if (over === drag.lastOver) return; // stops two cards swapping back and forth
  drag.lastOver = over ?? null;
  if (!over) return;

  const cards = [...$('grid').children];
  const movingDown = cards.indexOf(drag.card) < cards.indexOf(over);
  if (movingDown) over.after(drag.card);
  else over.before(drag.card);
}

function endDrag() {
  if (!drag) return;
  drag.card.classList.remove('dragging');
  drag = null;
  changeSettings({ order: [...$('grid').children].map((card) => card.dataset.id) });
}

function scrollNearEdges() {
  if (!drag) return;
  if (drag.y < EDGE) scrollBy(0, -SCROLL_SPEED);
  else if (drag.y > innerHeight - EDGE) scrollBy(0, SCROLL_SPEED);
  requestAnimationFrame(scrollNearEdges);
}

function moveWithKeys(event) {
  const step = STEPS[event.key];
  const card = event.target.closest('.handle')?.closest('.card');
  if (!step || !card) return;
  event.preventDefault();

  const order = [...settings.order];
  const from = order.indexOf(card.dataset.id);
  const to = from + step;
  if (to < 0 || to >= order.length) return;
  [order[from], order[to]] = [order[to], order[from]];
  changeSettings({ order });
}
