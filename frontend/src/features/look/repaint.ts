import { colorOf, mix, readColor, toneOf, writeColor, type Color, type Tone } from './color.ts';
import { isLight, type Look } from './look.ts';
import { ACCENT_TONES, BUBBLE_COLORS, FONTS, GREYS, PINK_HUE } from './palettes.ts';

type Paints = Pick<Look, 'theme' | 'accent'>;
export type Values = Record<string, string>;

const HEX = /#[0-9a-f]{3,8}\b/gi;
const ALWAYS_THE_SAME =
  /^--color-(brok|white|black|shade|shade-strong|remove|clip-|picture|film-|site-|reading|sheet|ink|address|paper|marker|night|map-time|talk-word|code-|work-paper|command|typed|draft)|^--shadow-(photo|pin|spot|marked|wipe)|^--text-shadow/;
const GREY_SPREAD = 13;
const LIGHTEST_ON_PAPER = 0.62;
const TEXT_LEVEL = 0xf5;
const ON_PAPER = 1.25;
const SHADOW_ON_PAPER = 0.4;

const spreadOf = ({ red, green, blue }: Color) => Math.max(red, green, blue) - Math.min(red, green, blue);
const levelOf = ({ red, green, blue }: Color) => (red + green + blue) / 3;
const isPink = ({ hue }: Tone) => hue > 335 || hue < 8;

function greyIn(theme: Look['theme'], level: number) {
  if (theme === 'night') return undefined;
  const scale = GREYS[theme].map(([at, color]) => ({ at, color: readColor(color) }));
  const next = scale.find(({ at }) => at >= level) ?? scale.at(-1);
  const before = scale.findLast(({ at }) => at <= level) ?? next;
  if (!next || !before) return undefined;
  return next.at === before.at
    ? next.color
    : mix(before.color, next.color, (level - before.at) / (next.at - before.at));
}

function paintGrey(color: Color, { theme }: Paints, isShadow: boolean) {
  const level = levelOf(color);
  const { alpha } = color;
  if (alpha < 1 && level < 1)
    return isLight(theme) && isShadow ? { ...color, alpha: alpha * SHADOW_ON_PAPER } : color;
  const isInk = alpha < 1 && level >= TEXT_LEVEL;
  const grey = greyIn(theme, isInk ? TEXT_LEVEL : level) ?? color;
  return { ...grey, alpha: isInk && isLight(theme) ? Math.min(alpha * ON_PAPER, 1) : alpha };
}

function onPaper(tone: Tone): Tone {
  const { lightness, strength } = tone;
  if (lightness > LIGHTEST_ON_PAPER)
    return {
      ...tone,
      lightness: 0.56 - (lightness - LIGHTEST_ON_PAPER) * 0.35,
      strength: Math.max(strength, 0.19),
    };
  if (lightness < 0.35) return { ...tone, lightness: 0.96 - lightness * 0.2, strength: strength * 0.4 };
  return tone;
}

function paintTone(color: Color, { theme, accent }: Paints) {
  let tone = toneOf(color);
  if (accent !== 'pink' && isPink(tone)) {
    const { hue, strength } = ACCENT_TONES[accent];
    tone = { ...tone, hue: (tone.hue - PINK_HUE + hue + 360) % 360, strength: tone.strength * strength };
  }
  return colorOf(isLight(theme) ? onPaper(tone) : tone, color.alpha);
}

export function repaint(name: string, value: string, paints: Paints) {
  if (ALWAYS_THE_SAME.test(name)) return value;
  return value.replace(HEX, hex => {
    const color = readColor(hex);
    const isGrey = spreadOf(color) < GREY_SPREAD;
    if (isGrey && paints.theme === 'night') return hex;
    if (!isGrey && !isLight(paints.theme) && !isPink(toneOf(color))) return hex;
    return writeColor(isGrey ? paintGrey(color, paints, name.includes('shadow')) : paintTone(color, paints));
  });
}

const repaintAll = (values: Values, paints: Paints) =>
  Object.fromEntries(Object.entries(values).map(([name, value]) => [name, repaint(name, value, paints)]));

function ownBubble({ bubble }: Look): Values {
  if (bubble === 'quiet') return {};
  return {
    '--color-own': BUBBLE_COLORS[bubble],
    '--color-own-text': '#fff',
    '--color-own-bar': '#ffffff80',
  };
}

const block = (selector: string, values: Values, more = '') =>
  `${selector}{${Object.entries(values)
    .map(([name, value]) => `${name}:${value};`)
    .join('')}${more}}`;

export function styleOf(look: Look, values: Values) {
  const { theme, accent, letters, size } = look;
  const night = accent === 'pink' ? values : repaintAll(values, { theme: 'night', accent });
  const isNight = theme === 'night';
  const root = {
    ...(isNight ? (accent === 'pink' ? {} : night) : repaintAll(values, look)),
    ...(accent !== 'pink' && { '--color-send': 'var(--color-pink-mid)' }),
    ...ownBubble(look),
    ...(letters !== 'system' && { '--font-sans': FONTS[letters] }),
    ...(size !== 15 && { '--text-message': `${size}px` }),
  };
  const nights = isNight ? '' : block('[data-night]', night, 'color:var(--color-text);color-scheme:dark;');
  return block(':root', root) + nights;
}
