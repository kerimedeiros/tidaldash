import { height, time } from '../format.js';
import { selectedDay } from '../state.js';

const row = ({ hi, t, v }) =>
  `<div><span>${hi ? 'High' : 'Low'}</span><b>${time(t)}</b><span>${height(v)}</span></div>`;

export const table = () => `<div class="list">${selectedDay().peaks.map(row).join('')}</div>`;
