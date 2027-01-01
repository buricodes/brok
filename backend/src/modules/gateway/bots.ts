import type { IncomingMessage } from 'node:http';
import { db } from '../../lib/store.ts';
import * as Transcript from '../../lib/transcript.ts';
import type { Agent } from '../../types/data.ts';
import { Control } from '../bots/index.ts';
import * as Chat from './chat.ts';
import type { Caller } from './keys.ts';
import type { Delivered, Reply } from './types.ts';

const LONGEST_WAIT_MS = 10 * 60_000;
const TEXT_CHARS = 20_000;

const answer = (body: object, status = 200): Reply => ({ status, body });

const findBot = (wanted: string) =>
  db.agents[wanted] || Object.values(db.agents).find(bot => bot.name.toLowerCase() === wanted.toLowerCase());
const describe = (bot: Agent) => ({
  id: bot.id,
  name: bot.name,
  purpose: bot.purpose || '',
  room: bot.kind === 2,
  busy: Transcript.isLive(bot.id),
  paused: Control.isPaused(bot.id) && bot.id !== db.settings.mainAgentId,
  main: bot.id === db.settings.mainAgentId,
});

export const listBots = (caller: Caller) =>
  answer({
    bots: Object.values(db.agents)
      .filter(bot => caller.team || caller.bot === bot.id)
      .map(describe),
  });

interface SentIn {
  text?: unknown;
  from?: unknown;
  wait?: unknown;
  timeoutSec?: unknown;
}
async function sendMessage(bot: Agent, caller: Caller, body: Buffer): Promise<Reply> {
  let input: SentIn;
  try {
    input = JSON.parse(body.toString() || '{}');
  } catch {
    return answer({ error: 'JSON body needed' }, 400);
  }
  const text = String(input.text || '').trim();
  if (!text) return answer({ error: 'text is required' }, 400);
  const stop = Control.blocked(bot.id);
  if (stop)
    return answer(
      { error: stop.kind === 'paused' ? `${bot.name} is paused` : `${bot.name} reached ${stop.reason}` },
      409,
    );
  const from = String(input.from || (caller.team ? 'Brok API' : 'an app')).slice(0, 40);
  const delivered = Chat.deliver(bot.id, text.slice(0, TEXT_CHARS), { from, isForUser: !!caller.team });
  if (input.wait === false) return answer({ queued: true }, 202);
  const limit = Math.min(LONGEST_WAIT_MS, (Number(input.timeoutSec) || 600) * 1000);
  const outcome = await Promise.race([
    delivered,
    new Promise<Delivered>(resolve => setTimeout(() => resolve({ ok: true, timedOut: true }), limit)),
  ]);
  return answer({ bot: bot.name, ...outcome }, outcome.timedOut ? 202 : 200);
}

function noSuchBot(name: string, caller: Caller) {
  if (!caller.team) return 'No such Bot';
  const names = Object.values(db.agents).map(bot => bot.name);
  return `There is no Bot called ${name.slice(0, 60)}. The team has: ${names.join(', ')}`;
}

export async function askBot(
  { name, wish }: { name: string; wish: string },
  { req, url, body, caller }: { req: IncomingMessage; url: URL; body: Buffer; caller: Caller },
): Promise<Reply> {
  const bot = findBot(name);
  if (!bot || !(caller.team || caller.bot === bot.id)) return answer({ error: noSuchBot(name, caller) }, 404);
  switch (`${req.method} ${wish}`) {
    case 'GET status':
      return answer(describe(bot));
    case 'GET messages': {
      const limit = Number(url.searchParams.get('limit')) || 30;
      return answer({ messages: Chat.history(bot.id, limit, url.searchParams.get('q') || '') });
    }
    case 'POST messages':
      return sendMessage(bot, caller, body);
    case 'POST interrupt':
      if (!caller.team) return answer({ error: 'team key needed' }, 403);
      Chat.interrupt(bot.id);
      return answer({ ok: true });
    default:
      return answer({ error: 'not found' }, 404);
  }
}
