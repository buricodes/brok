import { db, save, now, rid } from '../store.mjs';
import * as Transcript from '../transcript.mjs';
import * as Box from '../box.mjs';
import * as Attention from '../attention.mjs';
import { signedInAs } from './browser.mjs';
import { NORMAL_LIMIT, PREMIUM_LIMIT, postLength } from './length.mjs';
import { prepareClip, isUnchanged } from './clips.mjs';
import { parsePostLink, postedAt, lookUpPost } from './links.mjs';

const DAY = 86_400_000;
const LONGEST_THREAD = 15;
const LONGEST_TEXT = PREMIUM_LIMIT;
const NOT_HERE = 'That post is not in this chat any more.';
const WAITING = ['wait', 'later', 'posting'];

const activeCards = new Map();
let tellBot = () => {};
export const setTell = tell => {
  tellBot = tell;
};
export const tell = (agentId, text) => tellBot(agentId, text);

export const oneLine = (text, max = Infinity) =>
  String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
export const isWaiting = item => WAITING.includes(item.status);
export const cardOf = row => (row?.body.message?.type === 'x-card' ? row.body.message.x : null);

export function findCard(agentId, cardId) {
  const row = Transcript.find(String(agentId), String(cardId));
  const card = cardOf(row);
  if (!card) throw new Error(NOT_HERE);
  return { row, card };
}

export function findItem(agentId, cardId, itemId) {
  const { row, card } = findCard(agentId, cardId);
  const item = card.items.find(each => each.id === String(itemId));
  if (!item) throw new Error(NOT_HERE);
  return { row, card, item };
}

export function requireOpen(item) {
  if (item.status !== 'edit') throw new Error('This post can no longer be changed.');
}

function remember(agentId, cardId, items) {
  const needsNumbers = item => item.status === 'posted' && !item.stats && item.postedAt > now() - DAY;
  if (items.some(item => isWaiting(item) || needsNumbers(item))) activeCards.set(cardId, agentId);
  else activeCards.delete(cardId);
}

function saveCard(agentId, row, card) {
  Transcript.update(agentId, row, { message: { type: 'x-card', x: card } });
  remember(agentId, card.id, card.items);
}

export function updateItem(agentId, cardId, itemId, changes) {
  const { row, card } = findCard(agentId, cardId);
  const items = card.items.map(item => (item.id === itemId ? { ...item, ...changes } : item));
  saveCard(agentId, row, { ...card, items });
}

export function activeItems(onlyAgentId) {
  const found = [];
  for (const [cardId, agentId] of [...activeCards]) {
    if (onlyAgentId && agentId !== onlyAgentId) continue;
    try {
      if (!db.agents[agentId]) throw new Error(NOT_HERE);
      for (const item of findCard(agentId, cardId).card.items) found.push({ agentId, cardId, item });
    } catch {
      activeCards.delete(cardId);
    }
  }
  return found;
}

const count = value => {
  const [, digits, unit] = /^([\d.]+)([km]?)$/i.exec(String(value ?? '').replace(/[, ]/g, '')) || [];
  const number = Number(digits) * ({ k: 1e3, m: 1e6 }[unit?.toLowerCase()] || 1);
  return number > 0 ? Math.round(number) : 0;
};

async function answeredPost(draft) {
  const link = parsePostLink(draft.reply_to);
  if (!link)
    throw new Error('reply_to must be the full link of the post, like https://x.com/name/status/123.');
  const seen = draft.post_text && draft.author ? {} : await lookUpPost(link.url);
  const at = postedAt(link.id) || Date.parse(draft.posted_at || '') || 0;
  return {
    ...link,
    name: oneLine(draft.author, 60) || seen.name || link.handle,
    text: String(draft.post_text || seen.text || '')
      .trim()
      .slice(0, 600),
    at: at > now() + 60_000 ? 0 : at,
    views: count(draft.views),
    replies: count(draft.replies),
  };
}

export async function createItem(agentId, draft) {
  const thread = Array.isArray(draft.thread) && draft.thread.length ? draft.thread : [{ text: draft.text }];
  if (thread.length > LONGEST_THREAD)
    throw new Error(`A thread can be ${LONGEST_THREAD} posts long at most.`);
  if (draft.reply_to && thread.length > 1) throw new Error('A reply is one post. Leave thread out.');

  const clips = [];
  const addClip = clip => {
    if (!clips.some(known => known.path === clip.path)) clips.push(clip);
    return clip.path;
  };
  const posts = [];
  for (const [index, part] of thread.entries()) {
    const { text: words, clip: ownClip } = typeof part === 'object' && part ? part : { text: part };
    const text = String(words || '')
      .replace(/\r/g, '')
      .trim()
      .slice(0, LONGEST_TEXT);
    const wanted = ownClip || (index === 0 && draft.clip);
    const clip = wanted ? addClip(await prepareClip(agentId, wanted)) : '';
    if (!text && !clip) throw new Error('Every post needs words or a clip.');
    posts.push({ id: rid('p_'), text, clip });
  }
  for (const other of (draft.other_clips || []).slice(0, 5)) {
    const clip = await prepareClip(agentId, other).catch(() => null);
    if (clip) addClip(clip);
  }
  const to = draft.reply_to ? await answeredPost(draft) : null;
  return { id: rid('x_'), to, posts, clips, status: 'edit', fault: null };
}

function bestHour(agent) {
  const log = (agent?.xLog || []).filter(entry => entry.views > 0);
  if (log.length < 6) return null;
  const byHour = Map.groupBy(log, entry => new Date(entry.at).getHours());
  const average = entries => entries.reduce((sum, entry) => sum + entry.views, 0) / entries.length;
  const [best] = [...byHour]
    .filter(([, entries]) => entries.length > 1)
    .map(([hour, entries]) => ({ hour, views: average(entries) }))
    .sort((a, b) => b.views - a.views);
  return best ? best.hour : null;
}

async function learnHandle(agentId) {
  const port = await Box.awake(agentId).catch(() => 0);
  const handle = port ? await signedInAs(port).catch(() => '') : '';
  if (!handle) return;
  db.agents[agentId].xHandle = handle;
  save();
}

export async function addCard(agentId, { title, items, from }) {
  await learnHandle(agentId);
  const card = {
    id: rid('xc_'),
    title: oneLine(title, 140),
    items,
    best: bestHour(db.agents[agentId]),
    from,
  };
  Transcript.append(agentId, { id: card.id, kind: 'send-message', message: { type: 'x-card', x: card } });
  Attention.needs(agentId);
  return card.id;
}

export function withEdits(item, edits) {
  if (!Array.isArray(edits)) return item.posts;
  return item.posts.map(post => {
    const edit = edits.find(each => each.id === post.id);
    return typeof edit?.text === 'string' ? { ...post, text: edit.text.slice(0, LONGEST_TEXT) } : post;
  });
}

export const lengthLimit = agentId => (db.agents[agentId]?.xLong ? PREMIUM_LIMIT : NORMAL_LIMIT);

export function checkReady(agentId, item) {
  const agent = db.agents[agentId];
  if (!agent?.xPosting) throw new Error(`Posting is off for ${agent?.name || 'this Bot'}. Turn it on first.`);
  for (const post of item.posts) {
    if (!post.text.trim() && !post.clip) throw new Error('Write something, or add a clip.');
    const over = postLength(post.text) - lengthLimit(agentId);
    if (over > 0) throw new Error(`${over} ${over === 1 ? 'character' : 'characters'} too many for X.`);
    if (!post.clip) continue;
    const clip = item.clips.find(each => each.path === post.clip);
    if (!clip || !isUnchanged(clip))
      throw new Error('That clip was changed or moved after you saw it. Choose it again.');
  }
}

export function afterRestart(item) {
  const notPosted = { why: 'late', text: 'Brok was closed before it went out, so it was not posted.' };
  if (item.status === 'wait' || (item.status === 'posting' && !item.sending))
    return { ...item, status: 'edit', fault: notPosted };
  if (item.status === 'posting')
    return {
      ...item,
      status: 'unsure',
      fault: { why: 'unsure', text: 'Brok was closed while it was going out.' },
    };
  return item;
}

export function restoreCards() {
  for (const [agentId, rows] of Object.entries(db.transcripts || {})) {
    for (const row of rows) {
      const card = cardOf(row);
      if (!card) continue;
      const items = card.items.map(afterRestart);
      if (items.some((item, index) => item !== card.items[index])) saveCard(agentId, row, { ...card, items });
      else remember(agentId, card.id, items);
    }
  }
}
