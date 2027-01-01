import * as Gateway from './gateway.ts';
import type { Reply, TeamBot } from './gateway.ts';

const LONGEST_WAIT_SECONDS = 600;
const USUAL_MESSAGES = 20;

interface ToolInput {
  bot: string;
  message: string;
  wait?: boolean;
  timeout_sec?: number;
  limit?: number;
  query?: string;
}
interface TeamTool {
  name: string;
  description: string;
  inputSchema: { type: string; required?: string[]; properties: object };
  run: (input: ToolInput) => Promise<string>;
}

const words = (description: string) => ({ type: 'string', description });
const describe = (bot: TeamBot) =>
  [
    bot.name,
    bot.main ? ' (team lead)' : '',
    bot.room ? ' (group room)' : '',
    bot.busy ? ' [working]' : '',
    bot.paused ? ' [paused]' : '',
    bot.purpose ? `: ${bot.purpose}` : '',
  ].join('');
function replyText(answer: Reply) {
  if (answer.queued) return 'Sent; the Bot is working on it.';
  if (answer.timedOut) return 'Still working. Check later with read_bot_chat.';
  return answer.reply || answer.note || '(no reply)';
}

export const TEAM_TOOLS: TeamTool[] = [
  {
    name: 'list_bots',
    description:
      "List the Bots on the user's Brok team: name, job, whether each is working or paused, and which one leads.",
    inputSchema: { type: 'object', properties: {} },
    run: async () => (await Gateway.listBots()).bots.map(describe).join('\n'),
  },
  {
    name: 'send_to_bot',
    description:
      "Give a Bot a message or a job. By default waits for its reply (up to the timeout) and returns it. The message shows in the Bot's chat in Brok. Use the team lead to have work routed to the right Bot.",
    inputSchema: {
      type: 'object',
      required: ['bot', 'message'],
      properties: {
        bot: words('Bot name or id'),
        message: words('What to ask or do'),
        wait: { type: 'boolean', description: 'Wait for the reply (default true)' },
        timeout_sec: { type: 'number', description: 'How long to wait, at most 600' },
      },
    },
    run: async input =>
      replyText(
        await Gateway.ask(input.bot, {
          text: input.message,
          wait: input.wait !== false,
          timeoutSec: input.timeout_sec || LONGEST_WAIT_SECONDS,
          from: 'an outside assistant',
        }),
      ),
  },
  {
    name: 'read_bot_chat',
    description: "Read a Bot's recent chat, or search it for words.",
    inputSchema: {
      type: 'object',
      required: ['bot'],
      properties: {
        bot: words('Bot name or id'),
        limit: { type: 'number', description: 'How many messages, default 20' },
        query: words('Optional words to search for'),
      },
    },
    run: async ({ bot, limit, query }) =>
      Gateway.historyText(await Gateway.history(bot, String(limit || USUAL_MESSAGES), query)) ||
      'Nothing yet.',
  },
  {
    name: 'interrupt_bot',
    description: 'Stop what a Bot is doing right now.',
    inputSchema: { type: 'object', required: ['bot'], properties: { bot: words('Bot name or id') } },
    run: async ({ bot }) => {
      await Gateway.stop(bot);
      return 'Stopped.';
    },
  },
];
