import type { UpdateProgress } from '../../../../shared/update.ts';
import type { Trouble } from './types.ts';

const NOTHING: UpdateProgress = {
  phase: 'download',
  percent: null,
  secondsLeft: null,
  isOffline: false,
  waitingFor: [],
  trouble: null,
};

let current: UpdateProgress | null = null;

export const progress = () => current;
export const isUnderWay = () => !!current && current.phase !== 'failed';
export function enter(phase: UpdateProgress['phase'], news: Partial<UpdateProgress> = {}) {
  current = { ...NOTHING, phase, ...news };
}
export function report(news: Partial<UpdateProgress>) {
  if (current) current = { ...current, ...news };
}
export const fail = (trouble: Trouble) => enter('failed', { trouble });
export const clear = () => {
  current = null;
};
