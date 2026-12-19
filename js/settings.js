// The settings box, and closing any box by clicking outside it.
import { select } from './html.js';
import { $ } from './state.js';

const UNIT_SETTINGS = [
  {
    key: 'units',
    label: 'Tide height',
    choices: [
      ['ft', 'Feet'],
      ['m', 'Meters'],
    ],
  },
  {
    key: 'temp',
    label: 'Temperature',
    choices: [
      ['F', 'Fahrenheit'],
      ['C', 'Celsius'],
    ],
  },
  {
    key: 'wind',
    label: 'Wind speed',
    choices: [
      ['mph', 'Miles per hour'],
      ['kn', 'Knots'],
    ],
  },
  {
    key: 'clock',
    label: 'Clock',
    choices: [
      ['12', '12-hour'],
      ['24', '24-hour'],
    ],
  },
];

export function setupSettings() {
  $('open-settings').onclick = openSettings;
  for (const dialog of document.querySelectorAll('dialog')) dialog.addEventListener('click', closeFromOutside);
}

function openSettings() {
  const row = ({ key, label, choices }) =>
    `<div class="setting"><span>${label}</span>${select(key, label, choices)}</div>`;
  $('settings-body').innerHTML = UNIT_SETTINGS.map(row).join('');
  $('settings').showModal();
}

function closeFromOutside(event) {
  const dialog = event.currentTarget;
  if (event.target !== dialog) return;
  const { left, right, top, bottom } = dialog.getBoundingClientRect();
  const { clientX: x, clientY: y } = event;
  const inside = x >= left && x <= right && y >= top && y <= bottom;
  if (!inside) dialog.close();
}
