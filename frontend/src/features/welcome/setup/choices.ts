import type { SetupItem } from '@shared/welcome.ts';
import type { WelcomeState } from '../desk/state.ts';

export type MainPress = 'run' | 'answer' | 'save' | 'check';

interface Field {
  type: 'password' | 'email';
  label: string;
}

export function fieldOf({ job, key }: SetupItem, isAuto: boolean): Field | null {
  if (!isAuto) return key ? { type: 'password', label: key } : null;
  if (job?.ask?.key) return { type: 'password', label: job.ask.key };
  return job?.ask?.text ? { type: 'email', label: job.ask.text } : null;
}

export function mainPressOf(
  { job, key }: SetupItem,
  isAuto: boolean,
): { press: MainPress; words: string } | null {
  if (!isAuto) return key ? { press: 'save', words: 'Save' } : { press: 'check', words: 'Check again' };
  if (!job) return { press: 'run', words: 'Set it up' };
  if (job.state === 'error') return { press: 'run', words: 'Try again' };
  return job.ask ? { press: 'answer', words: job.ask.btn ?? '' } : null;
}

export function warningOf({ warning }: WelcomeState, { job }: SetupItem, isAuto: boolean) {
  if (warning || !isAuto) return warning;
  return (job?.state === 'error' ? job.error : job?.warn) ?? '';
}
