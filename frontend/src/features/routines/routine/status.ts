import type { Routine } from '@shared/routines.ts';
import { DAY, isSameDay, isToday, momentInWords } from '@/lib/times.ts';
import { numberInWords } from '../words.ts';

export interface Status {
  text: string;
  isWarning?: boolean;
}

export const lastRunOf = (routine: Routine) => routine.look.runs.at(-1);
export const isRunning = (routine: Routine) => lastRunOf(routine)?.s === 'running';

export const tomorrowOr = (time: number) =>
  isSameDay(time, Date.now() + DAY) ? 'tomorrow' : momentInWords(time);

export function needsALook(routine: Routine) {
  if (!routine.enabled || isRunning(routine)) return false;
  const { hold } = routine.look;
  return hold ? !hold.skip : lastRunOf(routine)?.s === 'failed';
}

export function statusOf(routine: Routine): Status {
  const { hold, next } = routine.look;
  const last = lastRunOf(routine);
  if (last?.s === 'running') return { text: 'Running now' };
  if (!routine.enabled) return { text: 'Paused' };
  if (hold?.skip) return { text: `Paused until ${tomorrowOr(hold.next ?? 0)}` };
  if (hold?.kind === 'signin') return { text: 'Needs you to sign in', isWarning: true };
  if (hold?.next && hold.next > Date.now())
    return { text: `Failed, next try ${momentInWords(hold.next)}`, isWarning: true };
  if (last?.s === 'failed') return { text: `Failed ${momentInWords(last.at)}`, isWarning: true };
  if (last) {
    const ended = last.end || last.at;
    return { text: `Done ${isToday(ended) ? 'at ' : ''}${momentInWords(ended)}` };
  }
  return { text: next ? `Starts ${momentInWords(next)}` : 'Has not run yet' };
}

export function goodRunsInARow({ look }: Routine) {
  const lastBad = look.runs.findLastIndex(run => run.s !== 'completed');
  return look.runs.length - 1 - lastBad;
}

export function summaryOf(routines: Routine[]) {
  const amount = routines.filter(needsALook).length;
  if (!amount) return 'What your Bots keep an eye on, and what they do by themselves.';
  const others = routines.length - amount;
  const rest = others ? `The ${others === 1 ? 'other is' : 'rest are'} running as usual.` : '';
  return `${numberInWords(amount)} ${amount === 1 ? 'needs' : 'need'} a look. ${rest}`;
}
