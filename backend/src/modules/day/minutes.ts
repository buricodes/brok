import type { Minutes } from './types.ts';

export const addMinutes = (minutes: Minutes, name: string, length: number) => {
  minutes[name] = (minutes[name] || 0) + length;
};
export const largestFirst = (minutes: Minutes) =>
  Object.entries(minutes).sort(([, one], [, other]) => other - one);
export const inWholeMinutes = (minutes: Minutes): Minutes =>
  Object.fromEntries(Object.entries(minutes).map(([name, length]) => [name, Math.round(length)]));
