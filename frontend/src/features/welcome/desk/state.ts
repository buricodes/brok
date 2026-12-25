import type { FirstJob, SuggestedBot, Topic } from '@shared/helpers.ts';
import type { ItemId, Welcome } from '@shared/welcome.ts';

export type Screen = 'team' | 'week' | 'helpers' | 'setup' | 'tour' | 'first';

export interface Week {
  text: string;
  picked: string[];
  off: string[];
  list: SuggestedBot[] | null;
  asked: string;
  on: Record<string, boolean>;
  open: string;
  added: string[];
  offered?: string[];
  note: string;
  isBusy: boolean;
  isAdding: boolean;
}

export interface LivePlace {
  x: number;
  y: number;
}

export interface Placing {
  count: number;
  isNew: boolean;
  chat: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'> | undefined;
}

export interface WelcomeState {
  welcome: Welcome;
  topics: Topic[];
  screen: Screen | '';
  cameFrom: Screen | '';
  returnsTo: Screen | '';
  bot: string;
  hasChosenBot: boolean;
  week: Week;
  item: ItemId;
  brain: string;
  provider: string;
  isAuto: boolean;
  later: Partial<Record<ItemId, boolean>>;
  isSettingUpAll: boolean;
  isOnlyItem: boolean;
  isBusy: boolean;
  isTyping: boolean;
  isCopied: boolean;
  warning: string;
  stop: number;
  notch: LivePlace | null;
  placing: Placing;
  message: string;
  isSent: boolean;
  wantsInterview: boolean;
  isListening: boolean;
  firstJobs: FirstJob[];
  entrances: number;
  scenes: number;
  visits: number;
  greetings: number;
  isLeaving: boolean;
}

export const emptyWeek = (): Week => ({
  text: '',
  picked: [],
  off: [],
  list: null,
  asked: '',
  on: {},
  open: '',
  added: [],
  note: '',
  isBusy: false,
  isAdding: false,
});

const ITEM_ORDER: ItemId[] = ['brain', 'docker', 'voice', 'mac', 'notes', 'email'];

export const itemsOf = ({ welcome }: Pick<WelcomeState, 'welcome'>) =>
  ITEM_ORDER.filter(id => welcome.items[id]);

export function isReady({ welcome, wantsInterview }: WelcomeState, id: ItemId) {
  const item = welcome.items[id];
  return !!item && (item.ready || item.any || (id === 'notes' && wantsInterview));
}

export const firstUnready = (state: WelcomeState) => itemsOf(state).find(id => !isReady(state, id));

export const homeOf = ({ welcome }: WelcomeState): Screen => (welcome.fresh ? 'week' : 'team');

export const botsAtWork = ({ week }: WelcomeState) =>
  (week.list ?? []).filter(bot => week.added.includes(bot.id));

export const showsFirstJobs = (state: WelcomeState) =>
  state.welcome.fresh && isReady(state, 'brain') && botsAtWork(state).length > 0;
