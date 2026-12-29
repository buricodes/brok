import type { NotchState, ViewName } from './types.ts';

export type Seen = Omit<NotchState, 'view'>;

const isBrokBusy = ({ phase, isTyping, isRecording }: Seen) =>
  phase === 'idle' || (phase === 'thinking' && !isTyping && !isRecording);

const isWaitingForWords = ({ phase, heard, isConversation, isInstructing, isHeld }: Seen) =>
  phase === 'listening' && isConversation && !isInstructing && !isHeld && !heard?.words.length;
const isMacWorking = (state: Seen) => !!state.news.mac && (isBrokBusy(state) || isWaitingForWords(state));
export const isMacWaiting = ({ news, pending, isAskedLater }: Seen) =>
  !!news.mac?.waiting && pending.length > 0 && !isAskedLater;

function macView(state: Seen): ViewName {
  if (isMacWaiting(state)) return 'ask';
  return state.isHovering ? 'mac' : 'closed';
}

export const isMeetingLive = ({ meeting }: Pick<NotchState, 'meeting'>) => meeting.now?.mode === 'live';

function meetingView(state: Seen, last: ViewName): ViewName | null {
  const { meeting, time, isHovering } = state;
  const mode = meeting.now?.mode;
  if (mode === 'ask' && (time < meeting.askUntil || isHovering)) return 'meetAsk';
  const isRead = isHovering && last === 'meetDone';
  if (meeting.written && mode !== 'live' && (time < meeting.writtenUntil || isRead)) return 'meetDone';
  return mode === 'live' && isHovering ? 'meet' : null;
}

function passingView(state: Seen, last: ViewName): ViewName | null {
  const { isDictating, isHovering, pending, nudge, time } = state;
  if (isDictating) return null;
  const meeting = isHovering && pending.length ? null : meetingView(state, last);
  if (meeting) return meeting;
  if (!nudge || isMeetingLive(state)) return null;
  return time < nudge.until || (isHovering && last === 'nudge') ? 'nudge' : null;
}

function hoverView(state: Seen): ViewName {
  const { news, botView, isWeekOpen, week, pending, daySummary, dayClosed, card, translation } = state;
  if (botView && news.working.some(({ id }) => id === botView)) return 'bot';
  if (isWeekOpen && week) return 'week';
  if (pending.length) return 'open';
  if (news.day?.summaryReady && dayClosed !== news.day.date && daySummary) return 'dayEnd';
  if (card?.isOpen) return 'card';
  return translation.on ? 'translate' : 'open';
}

function noticeView({ notice }: Seen): ViewName | null {
  if (!notice) return null;
  return notice.kind === 'answer' ? 'answer' : 'done';
}

export function viewOf(state: Seen, last: ViewName): ViewName {
  if (state.send) return 'send';
  if (state.isPicking) return 'closed';
  const notice = noticeView(state);
  if (notice) return notice;
  if (isMacWorking(state)) return macView(state);
  if (state.phase !== 'idle' || (state.swap && state.time < state.swap.until)) return 'talk';
  if (state.time < state.attentionUntil && state.pending.length) return 'ask';
  const passing = passingView(state, last);
  if (passing) return passing;
  if (state.isHovering) return hoverView(state);
  if (state.time < state.tourUntil) return 'open';
  return state.translation.on && state.time < state.translationUntil ? 'translate' : 'closed';
}
