export type Rgb = [red: number, green: number, blue: number];
export type Role = 'main' | 'light' | 'accent' | 'deep' | 'bulb' | 'cream';
export type Paint = Record<Role, { top: Rgb; low: Rgb }> & { glow: Rgb };
export interface Accent {
  turn: number;
  light: number;
}

const CIRCLE = Math.PI * 2;
const LIGHTEST = 0.885;
const PLAIN = 0.03;
const CREAM = { top: [0.95, 0.035, 1.4], low: [0.8, 0.075, 1.2] } as const;
const USUAL_ACCENT: Accent = { turn: 0.5, light: 0.03 };
const LEANS = [
  { hue: 0.43, lean: 0.3 },
  { hue: 0.8, lean: 0.42 },
  { hue: 1.25, lean: 0.34 },
  { hue: 2.65, lean: -0.34 },
  { hue: 3.1, lean: -0.16 },
  { hue: 4.45, lean: -0.46 },
  { hue: 5.1, lean: 0.26 },
  { hue: 6.1, lean: -0.17 },
];

const toLinear = (value: number) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
const toScreen = (value: number) => (value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055);
const within = (value: number) => Math.min(1, Math.max(0, value));

function lightnessChromaHue(hex: string) {
  const part = (from: number) => toLinear(parseInt(hex.slice(from, from + 2), 16) / 255);
  const [r, g, b] = [part(1), part(3), part(5)];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const redness = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const yellowness = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return {
    lightness: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    chroma: Math.hypot(redness, yellowness),
    hue: Math.atan2(yellowness, redness),
  };
}

function linearRgb(lightness: number, chroma: number, hue: number): Rgb {
  const a = chroma * Math.cos(hue);
  const b = chroma * Math.sin(hue);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

const isShowable = (rgb: Rgb) => rgb.every(value => value >= -0.001 && value <= 1.001);

function rgbOf(lightness: number, chroma: number, hue: number): Rgb {
  const light = Math.min(0.99, Math.max(0, lightness));
  let strength = chroma;
  let rgb = linearRgb(light, strength, hue);
  for (let tries = 0; tries < 24 && !isShowable(rgb); tries++) {
    strength *= 0.94;
    rgb = linearRgb(light, strength, hue);
  }
  const [red, green, blue] = rgb;
  return [toScreen(within(red)), toScreen(within(green)), toScreen(within(blue))];
}

function leanOf(hue: number) {
  let sum = 0;
  let weight = 0;
  for (const near of LEANS) {
    const away = Math.abs(((hue - near.hue + CIRCLE * 1.5) % CIRCLE) - Math.PI);
    const pull = 1 / (away * away + 0.01);
    sum += near.lean * pull;
    weight += pull;
  }
  return sum / weight;
}

export function paintFrom(hex: string, accent: Accent = USUAL_ACCENT): Paint {
  const { lightness, chroma, hue } = lightnessChromaHue(hex);
  const base = Math.min(lightness, LIGHTEST);
  const isPlain = chroma < PLAIN;
  const pair = (light: number, strength: number, turn = 0) => {
    const lean = isPlain ? 0 : leanOf(hue + turn);
    return {
      top: rgbOf(base + light + 0.085, chroma * strength * 1.05, hue + turn + lean),
      low: rgbOf(base + light - 0.05, chroma * strength * 1.2, hue + turn - lean * 0.2),
    };
  };
  return {
    main: pair(0, 1),
    light: pair(0.1, 0.85),
    accent: isPlain ? pair(-0.2, 1) : pair(accent.light, 1, accent.turn),
    deep: pair(-0.17, 0.85),
    bulb: pair(0.08, 0.95),
    cream: { top: rgbOf(...CREAM.top), low: rgbOf(...CREAM.low) },
    glow: isPlain ? rgbOf(0.95, 0.01, hue) : rgbOf(0.86, Math.min(0.15, chroma), hue),
  };
}
