export const MASCOTS = {
  circle: { model: 'orb', name: 'Round with a screen' },
  star: { model: 'star', name: 'Star' },
  clover: { model: 'robot', name: 'Robot' },
  wedge: { model: 'hood', name: 'One eye' },
  flower: { model: 'sprout', name: 'Sprout' },
  pebble: { model: 'planet', name: 'Robot with a ring' },
  heart: { model: 'pair', name: 'Two friends' },
  sparkle: { model: 'moon', name: 'Moon' },
  teardrop: { model: 'flame', name: 'Flame' },
  cloud: { model: 'cloud', name: 'Cloud' },
  capsule: { model: 'jellyfish', name: 'Jellyfish' },
  square: { model: 'turtle', name: 'Turtle' },
  hex: { model: 'dragon', name: 'Dragon' },
} as const;

type Shape = keyof typeof MASCOTS;
export type MascotName = (typeof MASCOTS)[Shape]['model'];

const isShape = (shape: string): shape is Shape => Object.hasOwn(MASCOTS, shape);
const mascotOf = (shape: string) => MASCOTS[isShape(shape) ? shape : 'pebble'];

export const modelOf = (shape: string): MascotName => mascotOf(shape).model;
export const mascotNameOf = (shape: string) => mascotOf(shape).name;
export const MASCOT_LIST = Object.entries(MASCOTS)
  .map(([shape, { name }]) => `${shape} = ${name.toLowerCase()}`)
  .join(', ');
