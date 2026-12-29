import type { NotchNews } from '@shared/notch.ts';
import { Store } from '@/lib/Store.ts';
import { NO_MEETING } from '../meeting/types.ts';
import type { NotchState } from './types.ts';
import { viewOf } from './viewOf.ts';

const NO_NEWS: NotchNews = { main: '', bots: [], working: [], ready: [], pending: [], plan: { out: false } };
export const USUAL_WIDTH = 520;

const startState = (): NotchState => ({
  time: Date.now(),
  view: 'closed',
  phase: 'idle',
  thinkingSince: 0,
  news: NO_NEWS,
  pending: [],
  unread: 0,
  isHovering: false,
  isPicking: false,
  tourUntil: 0,
  attentionUntil: 0,
  isAskedLater: false,
  botView: null,
  flash: null,
  notice: null,
  status: '',
  heard: null,
  spoken: { turn: 0, words: [], at: -1 },
  isDictating: false,
  isCommand: false,
  isHeld: false,
  isPolishing: false,
  isFinished: false,
  isTyping: false,
  isRecording: false,
  isConversation: false,
  isInstructing: false,
  canCutIn: false,
  translation: { on: false, items: [] },
  translationUntil: 0,
  card: null,
  cardWidth: USUAL_WIDTH,
  meeting: NO_MEETING,
  week: null,
  swap: null,
  isWeekOpen: false,
  daySummary: null,
  dayClosed: '',
  nudge: null,
  send: null,
  hotBot: '',
});

export class NotchStore extends Store<NotchState> {
  constructor() {
    super(startState());
  }

  change(change: Partial<Omit<NotchState, 'view' | 'time'>>) {
    const next = { ...this.state, ...change, time: Date.now() };
    this.set({ ...next, view: viewOf(next, this.state.view) });
  }

  tick = () => this.change({});

  flash(text: string, ms = 3000) {
    this.change({ flash: { text, until: Date.now() + ms } });
  }

  startAgain() {
    this.set(startState());
  }
}

export const notch = new NotchStore();
