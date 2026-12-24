import path from 'node:path';
import { db, save, now } from '../store.mjs';
import * as Transcript from '../transcript.mjs';
import * as Box from '../box.mjs';
import * as Attention from '../attention.mjs';
import * as Inbox from '../inbox.mjs';
import * as Signins from '../signins.mjs';
import { publish, readNumbers, PostStopped } from './browser.mjs';
import { postUrl, IS_TEST } from './links.mjs';
import * as Cards from './cards.mjs';

const setting = (name, fallback) => Number(process.env[name]) || fallback;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const UNDO_TIME = setting('BROK_X_WAIT', 10_000);
const GAP = setting('BROK_X_GAP', 3 * MINUTE);
const TICK = setting('BROK_X_TICK', 10_000);
const NUMBERS_AFTER = setting('BROK_X_LOOK', HOUR);
const LATEST_REPLY = 20 * MINUTE;
const LATEST_POST = 2 * HOUR;
export const MOST_A_DAY = 30;

const undoTimers = new Map();
const queued = new Set();
let queue = Promise.resolve();

const clock = time => new Date(time).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const computerPort = async agentId =>
  Number(IS_TEST && process.env.BROK_X_PORT) || (await Box.ensure(agentId))?.cdp;

export function countToday(agentId) {
  const posted = (db.agents[agentId]?.xLog || []).filter(entry => entry.at > now() - DAY).length;
  const planned = Cards.activeItems(agentId).filter(
    ({ item }) => Cards.isWaiting(item) && (item.at || 0) < now() + DAY,
  ).length;
  return posted + planned;
}

export function firstFreeSlot({ from, lastPosted = 0, taken, gap }) {
  let slot = Math.max(from, lastPosted + gap);
  for (const time of [...taken].sort((a, b) => a - b)) if (Math.abs(time - slot) < gap) slot = time + gap;
  return Math.round(slot);
}

export function nextSlot(agentId, from = now()) {
  const taken = Cards.activeItems(agentId)
    .filter(({ item }) => Cards.isWaiting(item))
    .map(({ item }) => item.at || now());
  return firstFreeSlot({ from, lastPosted: db.agents[agentId]?.xLast, taken, gap: GAP });
}

export function plan(agentId, cardId, itemId, at) {
  Cards.updateItem(agentId, cardId, itemId, { status: 'later', at, planned: true, fault: null });
}

export function start(agentId, cardId, itemId, at) {
  if (countToday(agentId) >= MOST_A_DAY)
    throw new Error(
      `That is ${MOST_A_DAY} posts in a day. More than that looks like spam to X, so carry on tomorrow.`,
    );
  if (at) return plan(agentId, cardId, itemId, at);
  const slot = nextSlot(agentId);
  if (slot > now())
    return Cards.updateItem(agentId, cardId, itemId, {
      status: 'later',
      at: slot,
      planned: false,
      fault: null,
    });
  Cards.updateItem(agentId, cardId, itemId, {
    status: 'wait',
    at: now() + UNDO_TIME,
    waitMs: UNDO_TIME,
    planned: false,
    fault: null,
  });
  undoTimers.set(
    itemId,
    setTimeout(() => enqueue(agentId, cardId, itemId), UNDO_TIME),
  );
}

export function cancel(agentId, cardId, itemId) {
  clearTimeout(undoTimers.get(itemId));
  undoTimers.delete(itemId);
  Cards.updateItem(agentId, cardId, itemId, { status: 'edit', fault: null });
}

export function cancelAll(agentId) {
  for (const { cardId, item } of Cards.activeItems(agentId))
    if (['wait', 'later'].includes(item.status)) cancel(agentId, cardId, item.id);
}

function enqueue(agentId, cardId, itemId) {
  undoTimers.delete(itemId);
  queued.add(itemId);
  queue = queue
    .then(() => post(agentId, cardId, itemId))
    .catch(error => console.error('x post', error.message))
    .finally(() => queued.delete(itemId));
  return queue;
}

function describeFailure(agent, item, { why, text, ids = [] }) {
  const partly = ids.length > 0 && item.posts.length > 1;
  if (why === 'unsure')
    return {
      title: 'Not sure your post went out',
      forBot: 'may or may not have gone out',
      changes: { status: 'unsure', fault: { why, text } },
    };
  if (partly)
    return {
      title: 'Your thread stopped halfway',
      forBot: 'went out only in part',
      changes: {
        status: 'posted',
        postedAt: now(),
        ids,
        url: postUrl(agent.xHandle, ids[0]),
        fault: {
          why: 'part',
          text: `${ids.length} of ${item.posts.length} posts went out, then X stopped. ${text}`,
        },
      },
    };
  return {
    title: why === 'check' ? 'X wants to know it is you' : 'Your post did not go out',
    forBot: 'did not go out',
    changes: { status: 'edit', fault: { why, text } },
  };
}

function stopPlanned(agentId, fault) {
  for (const { cardId, item } of Cards.activeItems(agentId))
    if (item.status === 'later') Cards.updateItem(agentId, cardId, item.id, { status: 'edit', fault });
}

function failed(agentId, cardId, item, failure) {
  const agent = db.agents[agentId];
  const { title, forBot, changes } = describeFailure(agent, item, failure);
  Cards.updateItem(agentId, cardId, item.id, changes);
  if (['check', 'out'].includes(failure.why)) stopPlanned(agentId, { why: failure.why, text: failure.text });

  const userMayBeAway = item.status === 'later';
  if (userMayBeAway || failure.why === 'check' || changes.status !== 'edit') {
    const message = changes.fault.text;
    Inbox.add({
      botId: agentId,
      section: 'heads',
      title,
      message: `${message} Your words are kept in ${agent.name}'s chat.`,
      level: 'attention',
      key: `xpost:${item.id}`,
    });
    Attention.pushAlert({ botId: agentId, botName: agent.name, title, message, level: 'attention' });
  }
  Cards.tell(agentId, `a post the user approved for X ${forBot}: ${failure.text} Do not post it yourself.`);
}

function succeeded(agentId, cardId, item, { ids, me }) {
  const agent = db.agents[agentId];
  const [first] = item.posts;
  const url = postUrl(me, ids[0]);
  const entry = {
    at: now(),
    id: ids[0],
    reply: !!item.to,
    text: Cards.oneLine(first.text, 160),
    clip: first.clip ? path.basename(first.clip) : '',
  };
  agent.xHandle = me;
  agent.xLog = [...(agent.xLog || []), entry].slice(-80);
  save();
  Cards.updateItem(agentId, cardId, item.id, { status: 'posted', postedAt: entry.at, ids, url, fault: null });
  const words = item.posts.map(part => part.text).join('\n\n');
  const answered = item.to ? `, as a reply to ${item.to.url}` : '';
  Cards.tell(agentId, `Brok posted this on X for the user${answered} (${url}):\n${words.slice(0, 2500)}`);
}

function failureFrom(error, sending) {
  if (error instanceof PostStopped) return error;
  console.error('x post', error.message);
  return sending
    ? { why: 'unsure', text: 'The connection dropped while posting.' }
    : { why: 'fail', text: 'The Bot’s browser stopped answering, so nothing was posted.' };
}

async function post(agentId, cardId, itemId) {
  const { item } = Cards.findItem(agentId, cardId, itemId);
  if (!['wait', 'later'].includes(item.status)) return;
  const agent = db.agents[agentId];
  try {
    Cards.checkReady(agentId, item);
  } catch (error) {
    return failed(agentId, cardId, item, { why: 'fail', text: error.message });
  }

  let sending = false;
  const onSending = () => {
    sending = true;
    agent.xLast = now();
    Cards.updateItem(agentId, cardId, itemId, { sending: true });
  };
  Cards.updateItem(agentId, cardId, itemId, { status: 'posting', sending: false });
  Signins.borrow(agentId, true);
  Box.hold(agentId);
  try {
    const port = await computerPort(agentId);
    if (!port) throw new PostStopped('fail', `${agent.name}'s computer did not start.`);
    const result = await publish(agentId, port, {
      to: item.to,
      me: agent.xHandle || '',
      posts: item.posts,
      onSending,
    });
    succeeded(agentId, cardId, item, result);
  } catch (error) {
    if (error.why === 'who') {
      agent.xHandle = error.me;
      save();
    }
    failed(agentId, cardId, item, failureFrom(error, sending));
  } finally {
    Signins.borrow(agentId, false);
  }
}

function missedItsTime(agentId, cardId, item) {
  const text = `Brok was not running at ${clock(item.at)}, so it did not go out.`;
  Cards.updateItem(agentId, cardId, item.id, { status: 'edit', fault: { why: 'late', text } });
  Attention.pushAlert({
    botId: agentId,
    botName: db.agents[agentId].name,
    title: 'Your post did not go out',
    message: text,
    level: 'attention',
  });
}

export function usualViews(log) {
  const views = log
    .map(entry => entry.views || 0)
    .filter(Boolean)
    .sort((a, b) => a - b);
  return views.length >= 4 ? views[views.length >> 1] : 0;
}

async function collectNumbers(agentId, cardId, item) {
  const agent = db.agents[agentId];
  const [postId] = item.ids;
  const port = await computerPort(agentId);
  const numbers = port ? await readNumbers(port, agent.xHandle, postId).catch(() => null) : null;
  if (!numbers) {
    const looks = (item.looks || 0) + 1;
    return Cards.updateItem(
      agentId,
      cardId,
      item.id,
      looks > 2 ? { looks, stats: { none: true } } : { looks },
    );
  }
  const usual = usualViews((agent.xLog || []).filter(entry => entry.id !== postId));
  const entry = (agent.xLog || []).find(each => each.id === postId);
  if (entry && !numbers.gone) {
    Object.assign(entry, { views: numbers.views || 0, likes: numbers.likes || 0 });
    save();
  }
  const didWell = !!usual && numbers.views >= usual * 1.5;
  Cards.updateItem(agentId, cardId, item.id, { stats: { ...numbers, at: now(), well: didWell } });
  if (numbers.gone) return;
  const words = Cards.oneLine(item.posts[0].text, 120);
  const compared = usual ? `; the usual is about ${usual} views` : '';
  Cards.tell(
    agentId,
    `an hour after posting, "${words}" (${item.url}) has ${numbers.views ?? 'unknown'} views, ${numbers.likes ?? 0} likes and ${numbers.replies ?? 0} replies${compared}. Use this for the next suggestions.`,
  );
}

const isDue = item => item.status === 'later' && item.at <= now();
const wantsNumbers = (agentId, item) =>
  item.status === 'posted' &&
  !item.stats &&
  item.ids?.length &&
  item.postedAt + NUMBERS_AFTER * (1 + (item.looks || 0)) < now() &&
  !Transcript.isLive(agentId);

async function tick() {
  for (const { agentId, cardId, item } of Cards.activeItems()) {
    if (isDue(item)) {
      const tooLate = now() - item.at > (item.to ? LATEST_REPLY : LATEST_POST);
      const tooSoon = (db.agents[agentId].xLast || 0) + GAP > now();
      if (tooLate) missedItsTime(agentId, cardId, item);
      else if (!tooSoon && !queued.has(item.id)) await enqueue(agentId, cardId, item.id);
    } else if (wantsNumbers(agentId, item)) await collectNumbers(agentId, cardId, item);
  }
}

let ticking = false;
export function startClock() {
  setInterval(async () => {
    if (ticking) return;
    ticking = true;
    try {
      await tick();
    } catch (error) {
      console.error('x tick', error.message);
    } finally {
      ticking = false;
    }
  }, TICK).unref();
}
