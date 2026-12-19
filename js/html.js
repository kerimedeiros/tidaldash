// Small pieces of HTML that more than one file needs.
import { settings } from './state.js';

/** Makes downloaded text safe to put in the page, so a station name can never run as code. */
export const escape = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** A big answer with a smaller line under it. */
export const bigNumber = (answer, detail) => `<div class="big">${answer}</div><div class="sub">${detail}</div>`;

/** A menu that saves its choice. `key` is the name of the setting it changes. */
export function select(key, label, choices) {
  const options = choices.map(([value, text]) => {
    const selected = String(settings[key]) === String(value) ? ' selected' : '';
    return `<option value="${value}"${selected}>${text}</option>`;
  });
  return `<select data-set="${key}" data-k="${key}" aria-label="${label}">${options.join('')}</select>`;
}

/** "Boston, MA", or just the name when there is no state. */
export const placeName = ({ name, state }) => escape(name) + (state ? `, ${escape(state)}` : '');
