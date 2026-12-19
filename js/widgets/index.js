// Every card in the app. To add one: name it in WIDGETS in store.js, then describe it here.
//   draw   returns the card's HTML
//   size   's' for a small number card, 'm' for medium (the default), 'l' for large
//   icon   the picture beside the title
//   title  only for titles that change. The rest come from store.js
//   menu   a control in the top corner
//   worksWithoutTides  true if the card can still be drawn when the tide download fails
import { best, bestTitle } from './best.js';
import { clock } from './clock.js';
import { moon } from './moon.js';
import { daylight, nextHigh, nextLow, waterLevel } from './numbers.js';
import { table } from './table.js';
import { tide, tideMenu, tideTitle } from './tide.js';
import { timeOfDay, timeOfDayMenu, timeOfDayTitle } from './time-of-day.js';
import { weather } from './weather.js';
import { week, weekMenu, weekTitle } from './week.js';

export const widgets = {
  best: { draw: best, title: bestTitle },
  tide: { draw: tide, title: tideTitle, menu: tideMenu, size: 'l' },
  low: { draw: nextLow, size: 's', icon: 'low' },
  level: { draw: waterLevel, size: 's', icon: 'level' },
  high: { draw: nextHigh, size: 's', icon: 'high' },
  sun: { draw: daylight, size: 's', icon: 'sun', worksWithoutTides: true },
  wx: { draw: weather, worksWithoutTides: true },
  moon: { draw: moon, worksWithoutTides: true },
  week: { draw: week, title: weekTitle, menu: weekMenu },
  peak: { draw: timeOfDay, title: timeOfDayTitle, menu: timeOfDayMenu },
  table: { draw: table },
  clock: { draw: clock },
};
