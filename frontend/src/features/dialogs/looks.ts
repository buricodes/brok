import type { Look } from '@/components/LookPicker.tsx';
import { FACE_COLORS, FACE_SHAPES } from '@shared/faces/index.ts';

export type NamedLook = Look & { name: string };

const MOST_NAMES = 2;
const DULL = ['white', 'gray'];

const anyOf = (list: string[]) => list[Math.floor(Math.random() * list.length)] ?? '';

export const firstLook = (): Look => ({
  shape: anyOf(FACE_SHAPES),
  color: anyOf(Object.keys(FACE_COLORS).filter(color => !DULL.includes(color))),
});

export function surprisingLook(look: Look, others: Look[]): Look {
  const pick = (all: string[], part: keyof Look) => {
    const rest = all.filter(value => value !== look[part]);
    const free = rest.filter(value => !others.some(other => other[part] === value));
    return anyOf(free.length ? free : rest);
  };
  return { shape: pick(FACE_SHAPES, 'shape'), color: pick(Object.keys(FACE_COLORS), 'color') };
}

const joined = (names: string[]) =>
  names.length <= MOST_NAMES
    ? names.join(' and ')
    : `${names.slice(0, MOST_NAMES).join(', ')} and ${names.length - MOST_NAMES} more`;

export function whoSharesLook({ shape, color }: Look, others: NamedLook[]) {
  const sameColor = others.filter(other => other.color === color);
  const sameLook = sameColor.filter(other => other.shape === shape);
  const names = (looks: NamedLook[]) => joined(looks.map(({ name }) => name));
  if (sameLook.length)
    return `${names(sameLook)} ${sameLook.length > 1 ? 'look' : 'looks'} exactly like this`;
  if (sameColor.length) return `${names(sameColor)} ${sameColor.length > 1 ? 'have' : 'has'} this colour too`;
  return 'Nobody else has this colour';
}
