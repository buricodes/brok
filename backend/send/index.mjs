import crypto from 'node:crypto';
import { db } from '../store.mjs';
import * as Attention from '../attention.mjs';
import * as Control from '../control.mjs';
import { call, PORT } from '../rpc.mjs';
import { KINDS, line } from './kinds.mjs';
import * as Material from './material.mjs';
import { likelyBot, remember, team } from './pick.mjs';
import { aboutSent, messageText, noteForBot } from './words.mjs';

const KEEP_MS = 60 * 60_000;
const ANSWER_LENGTH = 6000;
const waiting = new Map();
const quiet = new Set();

function forgetOld() {
  for (const [id, item] of waiting) if (Date.now() - item.at > KEEP_MS) waiting.delete(id);
}

export async function offer(given) {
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

function tellAnswer(botId, messageId, item) {
  return (ok, said) => {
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

export async function send({ id, botId, words }) {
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

export function opened({ messageId }) {
  quiet.add(line(messageId));
  if (quiet.size > 100) quiet.delete(quiet.values().next().value);
  return { ok: true };
}
