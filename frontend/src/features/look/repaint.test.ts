import { expect, test } from 'vitest';
import { contrast, readColor } from './color.ts';
import { ACCENTS, lookSchema, START_LOOK, THEMES, type Look } from './look.ts';
import { repaint, styleOf } from './repaint.ts';

const VALUES = {
  '--color-page': '#121212',
  '--color-raised': '#1f1f1f',
  '--color-text': '#f5f5f5',
  '--color-dim': '#a9a9ab',
  '--color-count': '#8e8e92',
  '--color-fill': '#f5f5f514',
  '--color-pink-soft': '#ff9fcf',
  '--color-pink-mid': '#ff7fbf',
  '--color-ok': '#2fd27a',
  '--color-warning': '#ffc06b',
  '--color-problem': '#ff8b8a',
  '--color-white': '#fff',
  '--shadow-menu': '0 18px 50px #000a',
};
const look = (part: Partial<Look>): Look => ({ ...START_LOOK, ...part });

test('the look Brok starts with changes nothing', () => {
  expect(styleOf(START_LOOK, VALUES)).toBe(':root{}');
});

test('words stay readable in every theme and accent', () => {
  for (const theme of THEMES)
    for (const accent of ACCENTS) {
      const paint = (name: keyof typeof VALUES) => readColor(repaint(name, VALUES[name], { theme, accent }));
      const page = paint('--color-page');
      expect(contrast(paint('--color-text'), page)).toBeGreaterThan(12);
      for (const name of [
        '--color-dim',
        '--color-count',
        '--color-pink-soft',
        '--color-pink-mid',
        '--color-ok',
        '--color-warning',
        '--color-problem',
      ] as const)
        expect(contrast(paint(name), page), `${name} in ${theme} with ${accent}`).toBeGreaterThan(4.4);
    }
});

test('white on pictures stays white, and shadows get lighter on paper', () => {
  const paper = { theme: 'paper', accent: 'pink' } as const;
  expect(repaint('--color-white', '#fff', paper)).toBe('#fff');
  expect(repaint('--shadow-menu', VALUES['--shadow-menu'], paper)).toBe('0 18px 50px #00000044');
});

test('places that stay dark keep their own colours on paper', () => {
  const [, night] = styleOf(look({ theme: 'paper' }), VALUES).split('[data-night]');
  expect(night).toContain('--color-page:#121212;');
});

test('only pink follows the accent', () => {
  const paints = { theme: 'night', accent: 'blue' } as const;
  expect(repaint('--color-ok', '#2fd27a', paints)).toBe('#2fd27a');
  const { red, blue } = readColor(repaint('--color-pink-mid', '#ff7fbf', paints));
  expect(blue).toBeGreaterThan(red);
});

test('a kept look with something unknown in it falls back part by part', () => {
  expect(lookSchema.parse({ theme: 'neon', accent: 'blue', size: 900 })).toEqual(look({ accent: 'blue' }));
});
