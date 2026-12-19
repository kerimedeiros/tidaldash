// The little pictures. Each one is a set of drawing instructions for an SVG <path>.

const RAIN_CLOUD = 'M7 14h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 7.1 3.5 3.5 0 0 0 7 14Z';
const wave = (y) => `M3 ${y}c1.5-1.5 3-1.5 4.5 0s3 1.5 4.5 0 3-1.5 4.5 0 3 1.5 4.5 0`;

/** Drawn on a 24 by 24 square. */
const PICTURES = {
  sun: 'M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M19 5l-1.4 1.4M6.4 17.6 5 19',
  moon: 'M19 14.5A8 8 0 0 1 9.5 5a8 8 0 1 0 9.5 9.5Z',
  cloud: 'M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 11.1 3.5 3.5 0 0 0 7 18Z',
  part: 'M8 20h9a3.5 3.5 0 0 0 .4-7A5 5 0 0 0 7.800 13.900 3.100 3.100 0 0 0 8 20ZM5.500 11.500A4 4 0 0 1 12 7M8.500 2v1.500M2.500 8H4M4.200 3.700l1.100 1.100M12.800 3.700l-1.100 1.100',
  rain: `${RAIN_CLOUD}M8 17l-1 3M12.5 17l-1 3M17 17l-1 3`,
  storm: `${RAIN_CLOUD}M13 14l-3 4h4l-3 4`,
  snow: `${RAIN_CLOUD}M8 18v.01M12 18v.01M16 18v.01M10 21v.01M14 21v.01`,
  fog: 'M7 13h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 6.1 3.5 3.5 0 0 0 7 13ZM5 17h14M7 20.500h10',
  warn: 'M12 3.5 22 20.5H2ZM12 10v4.5M12 17.5v.01',
  low: `M12 2.5v10M7.5 8.5l4.5 4.5 4.5-4.5${wave(19.5)}`,
  high: `M12 13V3M7.5 7.5 12 3l4.5 4.5${wave(19.5)}`,
  level: wave(6) + wave(12.5) + wave(19),
};

/** Drawn on a 16 by 16 square, for buttons. */
const BUTTON_PICTURES = {
  chevronDown: '<path d="m4 6 4 4 4-4"/>',
  star: '<path d="M8 1.600l2 4.100 4.500.6-3.300 3.100.8 4.500L8 11.700l-4 2.200.8-4.500L1.500 6.300 6 5.700Z"/>',
  sliders:
    '<path d="M1.5 4.5h7M12.5 4.5h2M1.5 11.5h2M7.5 11.5h7"/><circle cx="10.5" cy="4.5" r="2"/><circle cx="5.5" cy="11.5" r="2"/>',
  grip: '<path d="M3 5h10M3 8h10M3 11h10"/>',
  cross: '<path d="m4 4 8 8M12 4l-8 8"/>',
};

export const icon = (name, size) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="${PICTURES[name]}"/></svg>`;

export const buttonIcon = (name, attributes = '') =>
  `<svg viewBox="0 0 16 16" ${attributes} aria-hidden="true">${BUTTON_PICTURES[name]}</svg>`;
