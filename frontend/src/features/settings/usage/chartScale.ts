import type { Curve } from './weekCurve.ts';

export const HEIGHT = 232;
export const WIDTH = 1000;
const TOP = 112;

export const yOf = (used: number) => HEIGHT - (used / TOP) * HEIGHT;
export const pointAt = (at: number, used: number) => `${(at * WIDTH).toFixed(1)} ${yOf(used).toFixed(1)}`;
export const lineThrough = ({ points }: Curve) =>
  `M${points.map(({ at, used }) => pointAt(at, used)).join('L')}`;
