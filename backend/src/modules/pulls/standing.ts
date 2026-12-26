import type { PullStage } from '../../../../shared/pullWatch.ts';
import { askedForChanges } from './remarks.ts';
import type { PullReading } from './types.ts';

interface Standing {
  stage: PullStage;
  note: string;
  endedAt?: number;
}

const MOST_NAMES = 2;
export const STILL_CHECKING = 'GitHub is still checking it';
const READY = ['clean', 'has_hooks'];
const NOTES: Record<string, string> = {
  dirty: 'It clashes with newer changes',
  behind: 'It needs the newest changes first',
  unstable: 'A check has failed or is still running',
  blocked: 'GitHub does not allow the merge yet',
};

const waiting = (note: string): Standing => ({ stage: 'waiting', note });

function namesIn(names: string[]) {
  const others = names.length - MOST_NAMES;
  if (others > 0) return `${names.slice(0, MOST_NAMES).join(', ')} and ${others} more`;
  return names.join(' and ');
}

export function standingOf(reading: PullReading): Standing {
  const { pull, repository, viewer } = reading;
  if (pull.merged)
    return { stage: 'merged', note: '', endedAt: Date.parse(pull.merged_at ?? '') || Date.now() };
  if (pull.state === 'closed')
    return { stage: 'closed', note: '', endedAt: Date.parse(pull.closed_at ?? '') || Date.now() };
  if (pull.draft) return waiting('Still a draft');
  const unhappy = askedForChanges(reading);
  if (unhappy.length) return waiting(`${namesIn(unhappy)} asked for changes`);
  const asked = [
    ...(pull.requested_reviewers ?? []).map(({ login }) => login).filter(login => login !== viewer),
    ...(pull.requested_teams ?? []).map(({ name }) => name),
  ];
  if (asked.length) return waiting(`Waiting for ${namesIn(asked)}`);
  const state = pull.mergeable_state ?? '';
  if (!READY.includes(state)) return waiting(NOTES[state] ?? STILL_CHECKING);
  if (!viewer || !repository.permissions?.push) return waiting('Ready, but somebody else has to merge it');
  return { stage: 'ready', note: 'Only you are left' };
}
