import { Control } from '../bots/index.ts';
import { currentEngine } from './engine.ts';
import { isLead, possibleCheckers } from './repository.ts';

const GOOD_AT_IT = /\b(test|check|review|quality|qa|proof)/i;

export function pickChecker(workerId: string) {
  const busy = currentEngine().runningIds();
  const free = possibleCheckers(workerId).filter(
    ({ id, brain }) => !busy.includes(id) && !Control.blocked(id) && brain?.via !== 'local',
  );
  const best = free.find(({ purpose, description }) => GOOD_AT_IT.test(`${purpose} ${description}`));
  if (best ?? free[0]) return (best ?? free[0])!.id;
  return isLead(workerId) || busy.includes(workerId) || Control.blocked(workerId) ? '' : workerId;
}
