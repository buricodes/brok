import type { Accent, Bubble, Letters, Theme } from './look.ts';

type Greys = [level: number, color: string][];

const LEVELS = [0x0b, 0x0e, 0x12, 0x1f, 0x3b, 0x8d, 0xa9, 0xf5, 0xff];
const greys = (colors: string): Greys => colors.split(' ').map((color, place) => [LEVELS[place] ?? 0, color]);

export const GREYS: Record<Exclude<Theme, 'night'>, Greys> = {
  slate: greys('#121519 #171a1e #1d2126 #2a2f36 #454e59 #949da8 #abb3bd #f5f5f5 #ffffff'),
  pine: greys('#08100d #0c1512 #101b17 #1b2a24 #29443a #889d93 #a3b5ac #f5f5f5 #ffffff'),
  paper: greys('#fffdf8 #efebe3 #f7f4ee #e5e0d6 #cdc6b8 #6a645a #5f594f #24211c #0f0d0a'),
  snow: greys('#ffffff #f5f5f6 #ffffff #ebebed #d0d0d4 #67676c #5a5a5f #1a1a1c #000000'),
};

export const PINK_HUE = 352;
export const ACCENT_TONES: Record<Accent, { hue: number; strength: number }> = {
  pink: { hue: PINK_HUE, strength: 1 },
  orange: { hue: 52, strength: 1 },
  yellow: { hue: 89, strength: 1 },
  green: { hue: 158, strength: 1 },
  blue: { hue: 253, strength: 1 },
  violet: { hue: 293, strength: 1 },
  grey: { hue: 0, strength: 0 },
};

export const BUBBLE_COLORS: Record<Exclude<Bubble, 'quiet'>, string> = {
  pink: '#c81e76',
  blue: '#1f63c4',
  green: '#17724a',
  violet: '#6a45d6',
  orange: '#ad4c0c',
};

export const FONTS: Record<Letters, string> = {
  system: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', system-ui, sans-serif",
  round: "ui-rounded, 'SF Pro Rounded', sans-serif",
  book: "'New York', ui-serif, Georgia, serif",
  typewriter: "ui-monospace, 'SF Mono', Menlo, monospace",
};

export const THEME_DISCS: Record<Theme, [side: string, bubble: string]> = {
  night: ['#0e0e0e', '#2b2b2c'],
  slate: ['#171a1e', '#3d4650'],
  pine: ['#0c1512', '#29443a'],
  paper: ['#e5dfd2', '#f7f4ee'],
  snow: ['#e4e4e7', '#ffffff'],
};

export const ACCENT_DOTS: Record<'dark' | 'light', Record<Accent, string>> = {
  dark: {
    pink: '#ff7fbf',
    orange: '#ff9d5c',
    yellow: '#f2c744',
    green: '#4cc38a',
    blue: '#6aaeff',
    violet: '#b39bff',
    grey: '#d4d4d8',
  },
  light: {
    pink: '#d0207c',
    orange: '#b95410',
    yellow: '#8a6a00',
    green: '#16794c',
    blue: '#1f63c4',
    violet: '#6a45d6',
    grey: '#55555c',
  },
};

const QUIET: Record<Theme, string> = {
  night: '#3b3b3b',
  slate: '#454e59',
  pine: '#29443a',
  paper: '#cdc6b8',
  snow: '#d0d0d4',
};
export const bubbleDots = (theme: Theme): Record<Bubble, string> => ({
  quiet: QUIET[theme],
  ...BUBBLE_COLORS,
});
