import * as Reactions from '../../reactions/index.ts';
import { routineRuns } from '../wiring.ts';
import type { BotTool } from '../types.ts';

export const reactToMessage: BotTool = {
  name: 'react_to_message',
  description:
    'Put one emoji on the user\'s latest message. Use it instead of writing "ok", "noted" or "you\'re welcome", when their message needs no words back (thanks, good news, a small joke, a go ahead you act on at once). If the emoji says it all, end your turn without writing anything. Never use it in place of an answer, for bad news, or when their message starts with [voice]: those need words.',
  inputSchema: {
    type: 'object',
    required: ['emoji'],
    properties: { emoji: { type: 'string', enum: Reactions.BOT_EMOJIS } },
  },
  run: (agentId: string, { emoji }: { emoji?: unknown }) => {
    if (routineRuns.has(agentId)) throw new Error('This only works in your own chat with the user');
    Reactions.reactToUser(agentId, emoji);
    return 'Done. The user sees it on their message. Write nothing more unless there is something to say.';
  },
};
