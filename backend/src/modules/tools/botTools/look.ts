import { MASCOT_LIST } from '../../../../shared/faces/index.ts';
import { Looks } from '../../bots/index.ts';
import { botById } from '../repository.ts';
import type { BotTool } from '../types.ts';
import { hooks, routineRuns } from '../wiring.ts';
import { text } from '../../../lib/toolInput.ts';

const LONGEST_TITLE = 120;

interface LookWish {
  title?: unknown;
  shape?: unknown;
  color?: unknown;
}

function chosen(list: string[], wish: unknown, what: string) {
  if (!wish) return undefined;
  const wanted = String(wish).trim().toLowerCase();
  if (!list.includes(wanted))
    throw new Error(`There is no ${what} called ${wanted}. Pick one of: ${list.join(', ')}.`);
  return wanted;
}

export const changeOwnLook: BotTool = {
  name: 'change_own_look',
  description:
    'Change your own job title, face shape or colour in the app. Only when the user asks for it or agrees to it in this chat. Pass only what changes. The shapes are little characters: ' +
    `${MASCOT_LIST}.`,
  inputSchema: {
    type: 'object',
    properties: {
      title: text('One line job title'),
      shape: { type: 'string', enum: Looks.SHAPES },
      color: { type: 'string', enum: Looks.COLOURS },
    },
  },
  run: (agentId: string, wish: LookWish) => {
    if (!botById(agentId)) throw new Error('no such bot');
    if (routineRuns.has(agentId)) return 'Not changed: ask the user in your chat first, not from a routine.';
    const look = {
      purpose:
        String(wish.title ?? '')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, LONGEST_TITLE) || undefined,
      shape: chosen(Looks.SHAPES, wish.shape, 'shape'),
      color: chosen(Looks.COLOURS, wish.color, 'colour'),
    };
    if (!Object.values(look).some(Boolean)) throw new Error('Pass a title, a shape or a color.');
    hooks().updateBot!(agentId, look);
    return 'Changed. The user sees it now.';
  },
};
