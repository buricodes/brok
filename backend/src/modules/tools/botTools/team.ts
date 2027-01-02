import * as Brain from '../../memory/index.ts';
import { botNamed, findBot, isMainBot, otherBots } from '../repository.ts';
import { hooks } from '../wiring.ts';
import { NO_INPUT } from './schema.ts';
import type { BotChange, BotTool, NewBotWish } from '../types.ts';
import { text } from '../../../lib/toolInput.ts';

const LONGEST_NAME = 40;
const LONGEST_PURPOSE = 120;
const LONGEST_BRIEF = 4000;

export const listBots: BotTool = {
  name: 'list_bots',
  description: 'List the other Bots on this computer (name, id, purpose).',
  inputSchema: NO_INPUT,
  run: (agentId: string) =>
    JSON.stringify(
      otherBots(agentId).map(({ id, name, purpose, description }) => ({
        id,
        name,
        purpose: purpose || description || '',
      })),
      null,
      1,
    ),
};

export const createBot: BotTool = {
  name: 'create_bot',
  description:
    "Hire a new Bot for the user's team. Only for ongoing work none of the current Bots covers (check list_bots first; give it to an existing Bot if one fits). Unless the user plainly asked for a new Bot, ask them first with ask_user, naming the Bot and its job in one line. Write instructions as a clear brief from the user: the job, what to watch or produce, how often, what good looks like, when to notify them, and the tone. The new Bot introduces itself in its own chat. Afterwards hand it its first task with message_bot (it can set up its own routines).",
  inputSchema: {
    type: 'object',
    required: ['name', 'purpose', 'instructions'],
    properties: {
      name: text('Short friendly name, one word if possible'),
      purpose: text('One line job title, e.g. Invoice tracker'),
      instructions: text('The full brief, written as instructions from the user'),
      color: text('Optional avatar colour: blue, green, orange, red, purple or pink'),
      shape: text('Optional avatar shape: pebble, cloud or teardrop'),
    },
  },
  run: (agentId: string, { name, purpose, instructions, color, shape }: NewBotWish) => {
    if (!isMainBot(agentId))
      return 'Only Brok, the team lead, can hire Bots. Ask Brok with message_bot if a new Bot is needed.';
    const wanted = String(name).trim();
    const taken = botNamed(wanted);
    if (taken)
      return `There is already a Bot called ${taken.name} (id ${taken.id}). Pick another name, or use update_bot to change that one.`;
    const bot = hooks().createBot!({
      name: wanted.slice(0, LONGEST_NAME),
      purpose: String(purpose).slice(0, LONGEST_PURPOSE),
      instructions: String(instructions).slice(0, LONGEST_BRIEF),
      color,
      shape,
    });
    return `Hired ${bot.name} (id ${bot.id}). They are introducing themselves in their own chat now. Give them their first task with message_bot.`;
  },
};

export const updateBot: BotTool = {
  name: 'update_bot',
  description:
    "Change another Bot's name, job title or brief, for example when the user wants a Bot to take on different work. Only Brok, the team lead, can do this. Rewrite the whole brief, keeping what still applies.",
  inputSchema: {
    type: 'object',
    required: ['bot'],
    properties: {
      bot: text('Bot name or id'),
      name: text(''),
      purpose: text(''),
      instructions: text('The full new brief'),
    },
  },
  run: (agentId: string, change: BotChange & { bot: string }) => {
    if (!isMainBot(agentId)) return 'Only Brok, the team lead, can change Bots.';
    const bot = findBot(change.bot);
    if (!bot) return `No Bot called ${change.bot}. Use list_bots.`;
    if (bot.id === agentId) return 'Use evolve_self to change yourself.';
    const { name, purpose, instructions } = change;
    hooks().updateBot!(bot.id, { name, purpose, instructions });
    return `Updated ${bot.name}.`;
  },
};

export const messageBot: BotTool = {
  name: 'message_bot',
  description:
    'Send a message to another Bot (by name or id). It will work on it in its own chat and can reply to you the same way.',
  inputSchema: {
    type: 'object',
    required: ['bot', 'message'],
    properties: { bot: text('Bot name or id'), message: text('') },
  },
  run: (agentId: string, { bot, message }: { bot: string; message: string }) => {
    const target = findBot(bot);
    if (!target) throw new Error('No Bot named ' + bot);
    hooks().sendToBot?.(target.id, message, agentId);
    Brain.pulse(agentId, target.id);
    return `Sent to ${target.name}.`;
  },
};
