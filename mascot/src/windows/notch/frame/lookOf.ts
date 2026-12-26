import { closedLook } from '../closed/closedLook.ts';
import { openWidth } from '../open/openLayout.ts';
import { sendLook } from '../send/sendLook.ts';
import type { NotchState, ViewName } from '../state/types.ts';
import type { Look } from './look.ts';

const TALK: Look = { width: 460, radius: 28, shadow: 0.55 };
const DICTATION_WIDTH = 560;

const LOOKS: Record<Exclude<ViewName, 'closed' | 'open' | 'send' | 'talk'>, Look> = {
  ask: { width: 580, radius: 32, shadow: 0.55 },
  answer: { width: 480, radius: 28, shadow: 0.6 },
  done: { width: 470, radius: 30, shadow: 0.55 },
  bot: { width: 640, radius: 32, shadow: 0.55 },
  translate: { width: 560, radius: 30, shadow: 0.55 },
  mac: { width: 560, radius: 32, shadow: 0.55 },
  card: { width: 0, radius: 32, shadow: 0.55 },
  meet: { width: 480, radius: 28, shadow: 0.5 },
  meetAsk: { width: 480, radius: 28, shadow: 0.5 },
  meetDone: { width: 480, radius: 28, shadow: 0.5 },
  nudge: { width: 500, radius: 30, shadow: 0.55 },
  week: { width: 800, radius: 32, shadow: 0.55 },
  dayEnd: { width: 880, radius: 32, shadow: 0.55 },
};

export function lookOf(state: NotchState): Look {
  const { view, isDictating, isTyping, isFinished, cardWidth } = state;
  if (view === 'closed') return closedLook(state);
  if (view === 'send') return sendLook(state);
  if (view === 'open') return { width: openWidth(state), radius: 32, shadow: 0.55 };
  if (view === 'talk')
    return isDictating || isTyping || isFinished
      ? { width: DICTATION_WIDTH, radius: 34, shadow: 0.55 }
      : TALK;
  if (view === 'card') return { ...LOOKS.card, width: cardWidth };
  return LOOKS[view];
}
