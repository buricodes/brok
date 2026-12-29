import type { NotchAlert, NotchDay, NotchNews, PendingItem, DayNudge } from '@shared/notch.ts';
import type { Summary, WeekOfDays } from '@shared/day.ts';
import type { ShownCard } from '../card/types.ts';
import type { MeetingState } from '../meeting/types.ts';
import type { SendView } from '../send/types.ts';
import type { Translation } from '../translate/types.ts';

export type Phase = 'idle' | 'listening' | 'thinking' | 'speaking';
export type ViewName =
  | 'answer'
  | 'ask'
  | 'bot'
  | 'card'
  | 'closed'
  | 'dayEnd'
  | 'done'
  | 'mac'
  | 'meet'
  | 'meetAsk'
  | 'meetDone'
  | 'nudge'
  | 'open'
  | 'send'
  | 'talk'
  | 'translate'
  | 'week';

export interface Notice extends Partial<NotchAlert> {
  settingsPage?: string;
}
export type DaySummary = Summary & { at?: number | null };

export interface HeardLine {
  words: string[];
  softFrom: number;
  kept: Set<string> | null;
}
export interface SpokenLine {
  turn: number;
  words: string[];
  at: number;
}

export interface NotchState {
  time: number;
  view: ViewName;
  phase: Phase;
  thinkingSince: number;
  news: NotchNews;
  pending: PendingItem[];
  unread: number;
  isHovering: boolean;
  isPicking: boolean;
  tourUntil: number;
  attentionUntil: number;
  isAskedLater: boolean;
  botView: string | null;
  flash: { text: string; until: number } | null;
  notice: Notice | null;
  status: string;
  heard: HeardLine | null;
  spoken: SpokenLine;
  isDictating: boolean;
  isCommand: boolean;
  isHeld: boolean;
  isPolishing: boolean;
  isFinished: boolean;
  isTyping: boolean;
  isRecording: boolean;
  isConversation: boolean;
  isInstructing: boolean;
  canCutIn: boolean;
  translation: Translation;
  translationUntil: number;
  card: ShownCard | null;
  cardWidth: number;
  meeting: MeetingState;
  week: WeekOfDays | null;
  swap: { text: string; until: number } | null;
  isWeekOpen: boolean;
  daySummary: DaySummary | null;
  dayClosed: string;
  nudge: { given: DayNudge; until: number } | null;
  send: SendView | null;
  hotBot: string;
}
export type { NotchDay };
