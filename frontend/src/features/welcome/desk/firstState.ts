import type { ItemId, Welcome } from '@shared/welcome.ts';
import type { Topic } from '@shared/helpers.ts';
import { readPlace, type KeptPlace } from './keptPlace.ts';
import { emptyWeek, firstUnready, homeOf, type Screen, type WelcomeState } from './state.ts';
import type { Outside } from './window.ts';
import { FIRST_ASKS } from '../first/asks.ts';

interface Start {
  welcome: Welcome;
  topics: Topic[];
  askedItem?: string;
  outside: Outside;
}

const isItem = (welcome: Welcome, id: string | undefined): id is ItemId =>
  !!id && Object.hasOwn(welcome.items, id) && !!welcome.items[id as ItemId];

const freshState = ({ welcome, topics, outside }: Start): WelcomeState => ({
  welcome,
  topics,
  screen: '',
  cameFrom: '',
  returnsTo: '',
  bot: outside.mainBot,
  hasChosenBot: false,
  week: emptyWeek(),
  item: 'brain',
  brain: welcome.brain,
  provider: 'anthropic',
  isAuto: true,
  later: {},
  isSettingUpAll: false,
  isOnlyItem: false,
  isBusy: false,
  isTyping: false,
  isCopied: false,
  warning: '',
  stop: 0,
  notch: null,
  placing: { count: 0, isNew: false, chat: undefined },
  message: FIRST_ASKS[0],
  isSent: false,
  wantsInterview: false,
  isListening: false,
  firstJobs: [],
  entrances: 0,
  scenes: 0,
  visits: 0,
  greetings: 0,
  isLeaving: false,
});

function withPlace(state: WelcomeState, kept: KeptPlace, interview: string): WelcomeState {
  const wantsInterview = !!kept.meet && !state.welcome.about.met;
  return {
    ...state,
    week: { ...state.week, ...kept.week },
    item: isItem(state.welcome, kept.item) ? kept.item : 'brain',
    stop: kept.t || 0,
    ...(wantsInterview && { wantsInterview, message: interview }),
  };
}

function screenFor(state: WelcomeState, wanted: string | undefined): Screen {
  if (state.isOnlyItem) return 'setup';
  const known: Screen[] = ['setup', 'tour', 'first', homeOf(state)];
  if (state.welcome.fresh && state.week.list?.length) known.push('helpers');
  return known.find(screen => screen === wanted) ?? homeOf(state);
}

export function firstState(start: Start): { state: WelcomeState; screen: Screen } {
  const { welcome, askedItem, outside } = start;
  const kept = welcome.welcomed ? undefined : readPlace();
  let state = freshState(start);
  if (kept) state = withPlace(state, kept, outside.interview.title);
  if (kept?.item === undefined) state = { ...state, item: firstUnready(state) ?? state.item };
  if (isItem(welcome, askedItem)) state = { ...state, isOnlyItem: true, item: askedItem };
  return { state, screen: screenFor(state, kept?.scr) };
}
