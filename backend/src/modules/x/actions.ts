import path from 'node:path';
import { db, save, now, rid } from '../../lib/store.ts';
import * as Files from '../../lib/files.ts';
import * as Cards from './cards.ts';
import * as Schedule from './schedule/index.ts';
import { postLength } from './length.ts';
import { prepareClip, isInside } from './clips.ts';
import { makeCard } from './convert.ts';
import { OPS as MESSAGES } from './messages/actions.ts';
import type { Card, CardRequest, Item, ItemRequest, Post } from './types.ts';

interface OpenItem {
  agentId: string;
  card: Card;
  item: Item;
  posts: Post[];
  update: (changes: Partial<Item>) => void;
  request: ItemRequest;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const OLD_POST = 6 * HOUR;
const FURTHEST = 60 * 24 * HOUR;
const SHORTEN = (limit: number) =>
  `Shorten a post for X. Keep the joke, the meaning, the language, the lowercase or uppercase style and any link exactly. At most ${limit - 20} characters. No hashtags or quotes added, no dashes. Answer with the post only.`;

function chosenTime(at: unknown) {
  const time = Number(at);
  if (!time) return 0;
  if (time < now() + MINUTE / 2) throw new Error('That time has already passed.');
  if (time > now() + FURTHEST) throw new Error('Choose a time within the next two months.');
  return time;
}

const onOpenItem = (change: (open: OpenItem) => unknown) => async (request: ItemRequest) => {
  const agentId = String(request.agentId);
  const { card, item } = Cards.findItem(agentId, request.id, request.item);
  Cards.requireOpen(item);
  const posts = Cards.withEdits(item, request.posts);
  const update = (changes: Partial<Item>) => Cards.updateItem(agentId, card.id, item.id, changes);
  return change({ agentId, card, item, posts, update, request });
};

const replacePost = (posts: Post[], id: unknown, changes: Partial<Post>) =>
  posts.map(post => (post.id === id ? { ...post, ...changes } : post));

function postOne({ agentId, card, item, posts, update, request }: OpenItem) {
  const at = chosenTime(request.at);
  Cards.checkReady(agentId, { ...item, posts });
  update({ posts });
  Schedule.start(agentId, card.id, item.id, at);
}

function postAll({ agentId: agent, id }: CardRequest) {
  const agentId = String(agent);
  const { card } = Cards.findCard(agentId, id);
  const isTooOld = (item: Item) => item.to?.at && !item.anyway && now() - item.to.at > OLD_POST;
  const items = card.items.filter(item => item.status === 'edit' && !isTooOld(item));
  for (const item of items) {
    try {
      Cards.checkReady(agentId, item);
    } catch (error) {
      throw new Error(`“${Cards.oneLine(item.posts[0]!.text, 40)}”: ${(error as Error).message}`);
    }
  }
  if (Schedule.countToday(agentId) + items.length > Schedule.MOST_A_DAY)
    throw new Error(
      `That would be more than ${Schedule.MOST_A_DAY} posts in a day, which looks like spam to X.`,
    );
  let time = Schedule.nextSlot(agentId);
  for (const [index, item] of items.entries()) {
    if (index === 0) {
      Schedule.start(agentId, card.id, item.id);
      continue;
    }
    const distance = (8 + Math.random() * 6) * MINUTE;
    time = Schedule.nextSlot(agentId, time + distance);
    Schedule.plan(agentId, card.id, item.id, time);
  }
}

function undo({ agentId, id, item: itemId }: CardRequest) {
  const { card, item } = Cards.findItem(agentId, id, itemId);
  if (['posting', 'posted'].includes(item.status)) throw new Error('Too late, it is already on its way.');
  Schedule.cancel(String(agentId), card.id, item.id);
}

function skip({ agentId, item, update }: OpenItem) {
  update({ status: 'skipped', fault: null });
  const words = Cards.oneLine(item.posts[0]!.text, 160);
  Cards.tell(agentId, `the user skipped your suggested post for X: "${words}".`);
}

function saveQuietly({ item, posts }: Pick<OpenItem, 'item' | 'posts'>) {
  item.posts = posts;
  save();
}

function askForChange({ agentId, card, item, posts }: OpenItem) {
  saveQuietly({ item, posts });
  const number = card.items.findIndex(each => each.id === item.id) + 1;
  const words = posts.map(post => post.text).join('\n---\n');
  Cards.tell(
    agentId,
    `the user wants post ${number} in the X card changed (draft_x_post with change set to ${number}). It now reads:\n${words.slice(0, 3000)}`,
  );
}

function chooseClip({ item, posts, update, request }: OpenItem) {
  const clip = (request.path as string) || '';
  if (clip && !item.clips.some(each => each.path === clip)) throw new Error('Could not find that clip.');
  update({ posts: replacePost(posts, request.post, { clip }), fault: null });
}

function dropClip({ item, posts, update, request }: OpenItem) {
  const { path: dropped } = request;
  update({
    clips: item.clips.filter(clip => clip.path !== dropped),
    posts: posts.map(post => (post.clip === dropped ? { ...post, clip: '' } : post)),
    fault: null,
  });
}

async function addFile({ agentId, item, posts, update, request }: OpenItem) {
  const upload = path.resolve(String(request.path || ''));
  if (!isInside(upload, Files.UPLOADS)) throw new Error('Could not find that file.');
  const clip = await prepareClip(agentId, upload);
  if (request.name) clip.name = Cards.oneLine(request.name, 90).replace(/\.\w+$/, '');
  update({
    clips: [...item.clips, clip].slice(-20),
    posts: replacePost(posts, request.post, { clip: clip.path }),
    fault: null,
  });
}

function addPost({ item, posts, update }: OpenItem) {
  if (item.to) throw new Error('A reply is one post.');
  if (posts.length >= 15) throw new Error('A thread can be 15 posts long at most.');
  update({ posts: [...posts, { id: rid('p_'), text: '', clip: '' }] });
}

function removePost({ posts, update, request }: OpenItem) {
  if (posts.length < 2) throw new Error('This is the only post.');
  update({ posts: posts.filter(post => post.id !== request.post) });
}

async function shorten({ agentId, item, posts, update }: OpenItem) {
  const { haiku } = await import('../memory/index.ts');
  const limit = Cards.lengthLimit(agentId);
  const shorter: Post[] = [];
  for (const post of posts) {
    if (postLength(post.text) <= limit) {
      shorter.push(post);
      continue;
    }
    const reply = await haiku(SHORTEN(limit), `<post>\n${post.text}\n</post>`, { max: 400 });
    const text = String(reply)
      .replace(/<\/?post>/g, '')
      .trim();
    if (!text || postLength(text) > limit)
      throw new Error('Brok could not make it short enough. Take a few words out yourself.');
    shorter.push({ ...post, text });
  }
  update({ posts: shorter, fault: null, rev: (item.rev || 0) + 1 });
}

function switchPosting({ agentId, on }: { agentId: string; on?: unknown }) {
  const agent = db.agents[agentId];
  if (!agent || agent.kind === 2) throw new Error('No such Bot');
  agent.xPosting = !!on;
  if (!on) Schedule.cancelAll(agent.id);
  save();
  return { on: agent.xPosting };
}

function allowLongPosts({ agentId }: { agentId: string }) {
  const agent = db.agents[agentId];
  if (!agent) throw new Error('No such Bot');
  agent.xLong = true;
  save();
}

export const OPS = {
  'x-make': ({ agentId, row, words }: { agentId: unknown; row?: unknown; words?: unknown }) =>
    makeCard(String(agentId), { row: String(row || ''), words }),
  'x-edit': onOpenItem(saveQuietly),
  'x-send': onOpenItem(postOne),
  'x-all': postAll,
  'x-undo': undo,
  'x-skip': onOpenItem(skip),
  'x-ask': onOpenItem(askForChange),
  'x-clip': onOpenItem(chooseClip),
  'x-drop-clip': onOpenItem(dropClip),
  'x-file': onOpenItem(addFile),
  'x-more': onOpenItem(addPost),
  'x-less': onOpenItem(removePost),
  'x-anyway': onOpenItem(({ update }) => update({ anyway: true })),
  'x-alone': onOpenItem(({ posts, update }) => update({ to: null, posts, fault: null })),
  'x-short': onOpenItem(shorten),
  'x-on': switchPosting,
  'x-long': allowLongPosts,
  ...MESSAGES,
};
