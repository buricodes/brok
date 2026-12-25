export const FACE_SHAPES = [
  'circle',
  'pebble',
  'square',
  'teardrop',
  'cloud',
  'clover',
  'heart',
  'flower',
  'capsule',
  'wedge',
  'star',
  'sparkle',
  'hex',
];

const CENTRE = 20;
const SPARKLE = 'M20 5Q22.5 17.5 35 20Q22.5 22.5 20 35Q17.5 22.5 5 20Q17.5 17.5 20 5z';
const HEART =
  'M20 32C9.5 25 5.5 18.5 7.5 13.2 9.4 8.3 15.5 7.6 20 12.6 24.5 7.6 30.6 8.3 32.5 13.2 34.5 18.5 30.5 25 20 32z';
const TEARDROP =
  'M7.8 11.5C7.6 7 11 4.6 15.4 4.9 26.6 5.6 35.2 12.4 35.2 22.2 35.2 30.2 28.6 35.6 20.6 35.6 11.6 35.6 5.4 29 6.4 20.2 6.8 16.8 7.9 14.8 7.8 11.5z';
const EGG =
  'M20 4.8C27.6 4.8 32.6 14 32.6 22 32.6 30 27 35.4 20 35.4 13 35.4 7.4 30 7.4 22 7.4 14 12.4 4.8 20 4.8z';
const LEAF = 'M8 32C6.5 18.5 14.5 7.5 32.5 7.5 33.5 24 24.5 32.8 8 32z';
const PEBBLE = 'M21 5c8.6 0 14.6 6.4 14.1 15.6-.5 8.7-7.3 14.6-15.6 14.1S4.9 28 5.4 19.7C5.9 11 12.3 5 21 5z';
const PETALS = [0, 60, 120, 180, 240, 300];

const inRadians = (degrees: number) => (degrees * Math.PI) / 180;

function starPath(points: number, outer: number, inner: number, turn = -90) {
  const corners = Array.from({ length: points * 2 }, (_, corner) => {
    const reach = corner % 2 ? inner : outer;
    const angle = inRadians(turn + (corner * 180) / points);
    const x = (CENTRE + reach * Math.cos(angle)).toFixed(2);
    const y = (CENTRE + reach * Math.sin(angle)).toFixed(2);
    return `${x} ${y}`;
  });
  return `M${corners.join('L')}z`;
}

const path = (line: string) => (color: string) => `<path d="${line}" fill="${color}"/>`;
const softPath = (line: string, edge: number) => (color: string) =>
  `<path d="${line}" fill="${color}" stroke="${color}" stroke-width="${edge}" stroke-linejoin="round"/>`;
const circles =
  (...all: [x: number, y: number, radius: number][]) =>
  (color: string) =>
    all.map(([x, y, radius]) => `<circle cx="${x}" cy="${y}" r="${radius}" fill="${color}"/>`).join('');
const petal = (degrees: number): [number, number, number] => [
  CENTRE + 8.6 * Math.cos(inRadians(degrees)),
  CENTRE + 8.6 * Math.sin(inRadians(degrees)),
  6.4,
];

const DRAWINGS = new Map<string, (color: string) => string>([
  ['cloud', circles([13, 23, 8], [20, 15.5, 9.5], [28, 21, 8.5], [21, 26, 8.5])],
  [
    'square',
    color =>
      `<rect x="6.5" y="7" width="27" height="26" rx="8.5" fill="${color}" transform="rotate(-20 20 20)"/>`,
  ],
  ['circle', circles([20, 20.5, 15.6])],
  ['teardrop', path(TEARDROP)],
  ['sparkle', color => softPath(SPARKLE, 4)(color) + circles([20, 20, 8.5])(color)],
  ['clover', circles([20, 12.6, 7.6], [27.4, 20, 7.6], [20, 27.4, 7.6], [12.6, 20, 7.6], [20, 20, 7])],
  ['heart', softPath(HEART, 2)],
  ['flower', circles(...PETALS.map(petal), [20, 20, 9])],
  ['egg', path(EGG)],
  [
    'capsule',
    color =>
      `<rect x="4.5" y="11" width="31" height="18" rx="9" fill="${color}" transform="rotate(-10 20 20)"/>`,
  ],
  ['wedge', softPath('M21 8.5 32.5 30.5 7.5 30.5z', 7)],
  ['star', softPath(starPath(5, 14, 7.6), 4.5)],
  ['hex', softPath(starPath(3, 13, 13, 0), 6)],
  ['leaf', path(LEAF)],
]);
const drawPebble = path(PEBBLE);

const PLAIN_COLOR = /^#[0-9a-f]{3,8}$/i;
const FALLBACK_COLOR = '#ff2f92';

export function drawShape(shape: string, color: string) {
  const draw = DRAWINGS.get(shape) ?? drawPebble;
  return draw(PLAIN_COLOR.test(color) ? color : FALLBACK_COLOR);
}
