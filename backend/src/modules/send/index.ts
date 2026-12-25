import crypto from 'node:crypto';
import { db } from '../../lib/store.ts';
import { Attention } from '../approvals/index.ts';
import { Control } from '../bots/index.ts';
import { call, PORT } from '../../lib/rpc.ts';
import { KINDS, line } from './kinds.ts';
import * as Material from './material.ts';
import { likelyBot, remember, team } from './pick.ts';
import { aboutSent, messageText, noteForBot } from './words.ts';
import type { GivenItem, Item, SendRequest, WaitingItem } from './types.ts';

const KEEP_MS = 60 * 60_000;
const ANSWER_LENGTH = 6000;
const waiting = new Map<string, WaitingItem>();
const quiet = new Set<string>();

function forgetOld() {
  for (const [id, item] of waiting) if (Date.now() - item.at > KEEP_MS) waiting.delete(id);
}

export async function offer(given: GivenItem) {
  forgetOld();
  const item = { ...(await Material.read(given)), at: Date.now() };
  const id = crypto.randomUUID();
  waiting.set(id, item);
  const { kind, name, text, note, from } = item;
  return {
    id,
    kind,
    name: name || '',
    text: text || '',
    from: { app: from.app, what: note || from.title },
    pictures: await Material.previews(item.paths, `http://127.0.0.1:${PORT}`),
    ask: KINDS[kind].ask,
    bots: team(),
    pick: likelyBot(kind),
  };
}

function tellAnswer(botId: string, messageId: string, item: Item) {
  return (ok: boolean, said: unknown) => {
    const answer = String(said || '').trim();
    const seen = quiet.delete(messageId);
    if (!ok || !answer || seen || !db.agents[botId]) return;
    Attention.pushAlert({
      kind: 'answer',
      botId,
      botName: db.agents[botId].name,
      title: `${db.agents[botId].name} answered`,
      message: answer.slice(0, ANSWER_LENGTH),
      about: `You sent ${aboutSent(item)}`,
    });
  };
}

export async function send({ id, botId, words }: SendRequest) {
  const item = waiting.get(id);
  if (!item) throw new Error('This has been waiting too long. Send it again.');
  const bot = team().find(one => one.id === botId);
  if (!bot) throw new Error('That Bot is not there any more');
  const said = String(words || '').trim();
  const { kind, name, text, link, note, from, paths } = item;
  waiting.delete(id);
  if (bot.paused) Control.wakeOnly(botId);
  remember(kind, botId);
  const messageId = crypto.randomUUID();
  await call('BotService/SendUserMessage', {
    agentId: botId,
    messageId,
    text: messageText(item, said),
    sentAtMs: Date.now(),
    attachmentPaths: paths,
    sent: { kind, name, text, link, note, from, words: said },
    sentNote: noteForBot(item, said),
    onDone: tellAnswer(botId, messageId, item),
  });
  return { messageId, name: bot.name, busy: bot.busy };
}

export function opened({ messageId }: { messageId?: unknown }) {
  quiet.add(line(messageId));
  if (quiet.size > 100) quiet.delete(quiet.values().next().value!);
  return { ok: true };
}
