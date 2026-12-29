import { drawShape, FACE_SHAPES } from './shapes.ts';

export { drawShape, FACE_SHAPES };
export { MASCOT_LIST, mascotNameOf, modelOf, type MascotName } from './mascots.ts';

export interface FaceOwner {
  id?: string;
  color?: string | null;
  shape?: string | null;
}
export interface Look {
  color: string;
  shape: string;
}

export const FACE_COLORS: Record<string, string> = {
  white: '#F2F2F2',
  brown: '#A0703F',
  red: '#FF2D3F',
  orange: '#FF6A10',
  yellow: '#FFA51A',
  green: '#14C36B',
  cyan: '#12B3A0',
  blue: '#2A8CFF',
  violet: '#8B4DFF',
  magenta: '#FF2D96',
  gray: '#8A8A8A',
};
const OLD_COLOR_NAMES: Record<string, string> = {
  pink: 'magenta',
  teal: 'cyan',
  purple: 'violet',
  black: 'white',
};
const NO_COLOR = '#f2f2f2';
const MAIN_BOT_COLOR = 'magenta';
const GIVEN_COLORS = ['green', 'cyan', 'blue', 'violet', 'red', 'orange', 'yellow'];
const MAIN_BOT_SHAPE = 'circle';
const GIVEN_SHAPES = ['square', 'cloud', 'wedge'];
const EYE_PLACES: Record<string, string> = {
  star: '-4.5 5',
  sparkle: '-4.5 6',
  wedge: '-4 8.5',
  capsule: '-1.5 4.5',
  hex: '-3 3',
  heart: '-1.5 3',
  clover: '-3 3.5',
  flower: '-2.5 3',
  cloud: '-2.5 4.5',
};

const own = (names: Record<string, string>, name: string) =>
  Object.hasOwn(names, name) ? names[name] : undefined;

export function numberFrom(words: string) {
  let sum = 7;
  for (const letter of words) sum = (sum * 31 + letter.charCodeAt(0)) >>> 0;
  return sum;
}

export function colorNameOf(color?: string | null) {
  if (!color) return null;
  const name = own(OLD_COLOR_NAMES, color) ?? color;
  return own(FACE_COLORS, name) ? name : null;
}

const givenTo = (id: string | undefined, choices: string[]) =>
  choices[numberFrom(id ?? '') % choices.length] ?? '';

function shapeOf({ id, shape }: FaceOwner, mainBot?: string | null) {
  if (shape && FACE_SHAPES.includes(shape)) return shape;
  if (shape === 'egg') return 'teardrop';
  if (id && id === mainBot) return MAIN_BOT_SHAPE;
  return givenTo(id, GIVEN_SHAPES);
}

function colorNameFor({ id, color }: FaceOwner, mainBot?: string | null) {
  const chosen = colorNameOf(color);
  if (chosen) return chosen;
  if (id && id === mainBot) return MAIN_BOT_COLOR;
  return givenTo(id, GIVEN_COLORS);
}

export const lookOf = (bot: FaceOwner, mainBot?: string | null): Look => ({
  color: colorNameFor(bot, mainBot),
  shape: shapeOf(bot, mainBot),
});

export function drawFace(bot: FaceOwner, mainBot?: string | null) {
  const { color, shape } = lookOf(bot, mainBot);
  const place = own(EYE_PLACES, shape);
  const eye = colorNameOf(bot.color) === 'white' ? '#1a1a1a' : '#121212';
  const eyes =
    `<g${place ? ` transform="translate(${place})"` : ''}>` +
    `<rect x="19.5" y="11.7" width="3.8" height="7.4" rx="1.9" fill="${eye}" transform="rotate(-35 21.4 15.4)"/>` +
    `<rect x="27.1" y="8.6" width="3.2" height="6.9" rx="1.6" fill="${eye}" transform="rotate(-35 28.7 12.05)"/></g>`;
  const body = drawShape(shape, FACE_COLORS[color] ?? NO_COLOR);
  return `<svg viewBox="0 0 40 40"><g class="fb">${body}<g class="fe">${eyes}</g></g></svg>`;
}
