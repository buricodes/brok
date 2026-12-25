import type { NotchMeeting } from '@shared/notch.ts';
import { notch } from '../state/NotchStore.ts';
import { playCue } from '../voice/cues.ts';
import type { MeetingState } from './types.ts';

const SHOWN_MS = 12_000;

function nextMeeting(before: MeetingState, now: NotchMeeting | null): MeetingState {
  const until = Date.now() + SHOWN_MS;
  const next = { ...before, now, seenAt: Date.now() };
  if (now?.mode !== 'live') Object.assign(next, { recap: '', isRecapping: false, isMarked: false });
  if (now?.mode !== 'ask') next.askedFor = '';
  else if (before.askedFor !== now.app) Object.assign(next, { askedFor: now.app, askUntil: until });
  if (now?.mode === 'done' && before.written?.id !== now.id)
    Object.assign(next, { written: now, writtenUntil: until, given: '' });
  return next;
}

export function takeMeeting(now: NotchMeeting | null) {
  const before = notch.state.meeting;
  notch.change({ meeting: nextMeeting(before, now) });
  if (now?.mode === before.now?.mode) return;
  if (now?.mode === 'ask') playCue('needs');
  if (now?.mode === 'done') playCue('done');
}
