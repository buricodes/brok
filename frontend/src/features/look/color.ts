export interface Color {
  red: number;
  green: number;
  blue: number;
  alpha: number;
}
export interface Tone {
  lightness: number;
  strength: number;
  hue: number;
}

const FULL = 255;
const NARROWER = 0.95;

export function readColor(hex: string): Color {
  const digits = hex.slice(1);
  const pairs = digits.length < 6 ? [...digits].map(digit => digit + digit) : (digits.match(/../g) ?? []);
  const [red = 0, green = 0, blue = 0, alpha = FULL] = pairs.map(pair => parseInt(pair, 16));
  return { red, green, blue, alpha: alpha / FULL };
}

const twoDigits = (part: number) =>
  Math.round(Math.min(Math.max(part, 0), FULL))
    .toString(16)
    .padStart(2, '0');

export function writeColor({ red, green, blue, alpha }: Color) {
  const solid = `#${[red, green, blue].map(twoDigits).join('')}`;
  return alpha >= 1 ? solid : solid + twoDigits(alpha * FULL);
}

const toLinear = (part: number) => {
  const share = part / FULL;
  return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
};
const fromLinear = (share: number) =>
  FULL * (share <= 0.0031308 ? share * 12.92 : 1.055 * share ** (1 / 2.4) - 0.055);

export function toneOf({ red, green, blue }: Color): Tone {
  const [r, g, b] = [toLinear(red), toLinear(green), toLinear(blue)];
  const long = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const middle = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const short = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const lightness = 0.2104542553 * long + 0.793617785 * middle - 0.0040720468 * short;
  const across = 1.9779984951 * long - 2.428592205 * middle + 0.4505937099 * short;
  const along = 0.0259040371 * long + 0.7827717662 * middle - 0.808675766 * short;
  const hue = (Math.atan2(along, across) * 180) / Math.PI;
  return { lightness, strength: Math.hypot(across, along), hue: (hue + 360) % 360 };
}

function partsOf({ lightness, strength, hue }: Tone) {
  const angle = (hue * Math.PI) / 180;
  const [across, along] = [strength * Math.cos(angle), strength * Math.sin(angle)];
  const long = (lightness + 0.3963377774 * across + 0.2158037573 * along) ** 3;
  const middle = (lightness - 0.1055613458 * across - 0.0638541728 * along) ** 3;
  const short = (lightness - 0.0894841775 * across - 1.291485548 * along) ** 3;
  return [
    4.0767416621 * long - 3.3077115913 * middle + 0.2309699292 * short,
    -1.2684380046 * long + 2.6097574011 * middle - 0.3413193965 * short,
    -0.0041960863 * long - 0.7034186147 * middle + 1.707614701 * short,
  ];
}

export function colorOf(tone: Tone, alpha: number): Color {
  let fitting = tone;
  while (fitting.strength > 0.002 && partsOf(fitting).some(part => part < -0.001 || part > 1.001))
    fitting = { ...fitting, strength: fitting.strength * NARROWER };
  const [red = 0, green = 0, blue = 0] = partsOf(fitting).map(part => fromLinear(Math.max(part, 0)));
  return { red, green, blue, alpha };
}

export function mix(from: Color, to: Color, share: number): Color {
  const between = (part: 'red' | 'green' | 'blue') => from[part] + (to[part] - from[part]) * share;
  return { red: between('red'), green: between('green'), blue: between('blue'), alpha: from.alpha };
}

export function contrast(one: Color, other: Color) {
  const light = ({ red, green, blue }: Color) =>
    0.2126 * toLinear(red) + 0.7152 * toLinear(green) + 0.0722 * toLinear(blue) + 0.05;
  const [darker = 1, lighter = 1] = [light(one), light(other)].sort((a, b) => a - b);
  return lighter / darker;
}
