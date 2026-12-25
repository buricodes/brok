const COLOURS = ['blue', 'green', 'orange', 'red', 'purple', 'pink'];
const CLOSEST: Record<string, string> = {
  yellow: 'orange',
  amber: 'orange',
  cyan: 'blue',
  teal: 'green',
  chrome: 'blue',
  gray: 'blue',
  grey: 'blue',
  indigo: 'purple',
  violet: 'purple',
  lime: 'green',
  magenta: 'pink',
  rose: 'pink',
};
const SLUG_LENGTH = 48;

export function colourOf(wanted = '') {
  if (COLOURS.includes(wanted)) return wanted;
  return CLOSEST[wanted] || COLOURS[Math.floor(Math.random() * COLOURS.length)]!;
}

export const slug = (name: unknown) =>
  String(name || 'team')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, SLUG_LENGTH) || 'team';
