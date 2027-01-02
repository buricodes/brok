import type { BotTool } from '../../tools/index.ts';
import * as Control from '../control/index.ts';
import { findBot, isLead } from '../repository.ts';
import { onlyLead } from './shared.ts';
import { text } from '../../../lib/toolInput.ts';

interface ForBot {
  bot?: string;
}

function pause({ bot: wanted }: ForBot) {
  if (!wanted) return Control.pause();
  const bot = findBot(wanted);
  if (!bot) return `No Bot called ${wanted}.`;
  return isLead(bot.id) ? 'Brok cannot pause itself.' : Control.pause(bot.id);
}
function resume({ bot: wanted }: ForBot) {
  if (!wanted) return Control.resume();
  const bot = findBot(wanted);
  return bot ? Control.resume(bot.id) : `No Bot called ${wanted}.`;
}

export const pauseBot: BotTool = {
  name: 'pause_bot',
  description:
    'Pause a Bot (stops what it is doing now and keeps it from starting anything, including routines) or every Bot at once, for example when the user wants to save usage or stop all work for now. Brok itself stays on so the user can ask to resume. Only Brok, the team lead, can do this.',
  inputSchema: { type: 'object', properties: { bot: text('Bot name or id; leave out to pause every Bot') } },
  run: onlyLead(pause),
};

export const resumeBot: BotTool = {
  name: 'resume_bot',
  description: 'Resume a paused Bot, or every Bot when no Bot is given.',
  inputSchema: {
    type: 'object',
    properties: { bot: text('Bot name or id; leave out to resume every Bot') },
  },
  run: onlyLead(resume),
};
