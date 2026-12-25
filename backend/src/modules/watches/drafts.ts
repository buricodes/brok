import { now, rid } from '../../lib/store.ts';
import * as Apps from '../apps/index.ts';
import * as Email from '../email/index.ts';
import * as WebRead from '../webRead/index.ts';
import * as Changes from './changes/index.ts';
import { condsFor, needsValue, toCondition } from './conditions.ts';
import { draftOut, refreshCard } from './draftCards.ts';
import { firstLook } from './firstLook.ts';
import { drafts, hasBot, removePicture, saveWatches, watches } from './repository.ts';
import { short, wishOf } from './texts.ts';
import { minutes } from './timing.ts';
import type { DraftChange, WatchDraft, WatchRequest } from './types.ts';

const MOST_WATCHES = 60;
const MOST_DRAFTS = 40;
const MOST_ITEMS = 500;
const MOST_TEXT = 60_000;
const NAME_LENGTH = 80;
const WORDS_LENGTH = 120;
const EMAIL_EVERY = 5;

const notOpen = () => new Error('This is not open any more.');
const wordsOf = (text: unknown) =>
  String(text || '')
    .trim()
    .slice(0, WORDS_LENGTH);

export function refuseWhenFull() {
  if (Object.keys(watches()).length >= MOST_WATCHES)
    throw new Error(`Your Bots already watch ${MOST_WATCHES} things. Stop one first.`);
}

export function openDraft(id: string, statuses = ['ask']) {
  const draft = drafts()[id];
  if (!draft || !statuses.includes(draft.status)) throw notOpen();
  return draft;
}

function forgetDraft({ id, picture }: WatchDraft) {
  delete drafts()[id];
  if (picture) removePicture(id);
}

function forgetOldDrafts() {
  const newestFirst = Object.values(drafts()).sort((one, other) => other.at - one.at);
  newestFirst.slice(MOST_DRAFTS).forEach(forgetDraft);
}

function pageName({ part, text, title, host }: WatchDraft) {
  const isPrice = part && Changes.isMoney(text!);
  return isPrice ? `Price of ${title || host}` : title || host;
}

async function fillPage(draft: WatchDraft, asked: WatchRequest) {
  const { href, hostname } = WebRead.clean(asked.link);
  draft.url = href;
  draft.host = hostname.replace(/^www\./, '');
  await firstLook(draft, asked.part);
  draft.name = short(asked.name || pageName(draft), NAME_LENGTH);
}

async function fillApp(draft: WatchDraft, asked: WatchRequest) {
  const input = typeof asked.input === 'string' ? JSON.parse(asked.input || '{}') : asked.input || {};
  const seen = await Apps.look(draft.agentId, { app: asked.app, tool: String(asked.tool || ''), input });
  const items = Changes.itemsIn(seen.data) || Changes.itemsIn(seen.text);
  Object.assign(draft, {
    app: seen.id,
    appName: seen.name,
    tool: String(asked.tool),
    input,
    items,
    text: items ? items.map(({ text }) => text).join('\n') : WebRead.tidy(seen.text),
    name: short(asked.name || seen.name, NAME_LENGTH),
  });
}

function emailName({ from, words }: WatchDraft) {
  if (from) return `Email from ${from}`;
  return words ? `Email about ${words}` : 'New email';
}

function fillEmail(draft: WatchDraft, asked: WatchRequest) {
  if (!Email.accounts().length)
    throw new Error('No email account is connected yet. Use connect_email first.');
  Object.assign(draft, { from: wordsOf(asked.from), words: wordsOf(asked.words), items: [], text: '' });
  draft.name = short(asked.name || emailName(draft), NAME_LENGTH);
  draft.every = minutes(asked.every || EMAIL_EVERY);
}

const FILLERS: Record<string, (draft: WatchDraft, asked: WatchRequest) => Promise<void> | void> = {
  page: fillPage,
  app: fillApp,
  email: fillEmail,
};

function kindOf({ app, link }: WatchRequest) {
  if (app) return 'app';
  return link ? 'page' : 'email';
}

function wantedCond({ when, value }: WatchRequest) {
  if (!when) return null;
  try {
    return toCondition(when, value);
  } catch {
    return null;
  }
}

export async function draft(agentId: string, asked: WatchRequest): Promise<WatchDraft> {
  if (!hasBot(agentId)) throw new Error('No such Bot');
  refuseWhenFull();
  const made = {
    id: rid('wd_'),
    at: now(),
    agentId,
    status: 'ask',
    every: minutes(asked.every),
    then: wishOf(asked.then || ''),
    kind: kindOf(asked),
    cond: null,
  } as unknown as WatchDraft;
  await FILLERS[made.kind]!(made, asked);
  made.named = !!asked.name;
  if (made.items) made.items = made.items.slice(0, MOST_ITEMS);
  made.text = String(made.text || '').slice(0, MOST_TEXT);
  made.conds = condsFor(made);
  made.cond = wantedCond(asked) || made.conds[0]!;
  if (made.cond.is === 'new' && !made.items) made.cond = made.conds[0]!;
  drafts()[made.id] = made;
  forgetOldDrafts();
  saveWatches();
  return made;
}

function choosePart(draft: WatchDraft, part: string, name?: string) {
  const chosen = part ? (draft.parts || []).find(({ path }) => path === part) : null;
  if (part && !chosen) throw new Error('That part is not on the page.');
  draft.part = part;
  draft.sig = chosen?.sig || '';
  draft.text = chosen ? chosen.text : '';
  draft.conds = condsFor(draft);
  draft.cond = draft.conds[0]!;
  draft.partMoved = true;
  if (!name && !draft.named) draft.name = short(pageName(draft), NAME_LENGTH);
}

function chooseCond(draft: WatchDraft, { is, value }: DraftChange) {
  const cond = toCondition(is!, value);
  if (needsValue(is!)) draft.conds = draft.conds.filter(one => one.is !== is).toSpliced(1, 0, cond);
  draft.cond = cond;
}

export function changeDraft(change: DraftChange) {
  const { part, every, agentId, then, name } = change;
  const draft = openDraft(change.id);
  if (part !== undefined && part !== draft.part) choosePart(draft, part, name);
  if (change.is) chooseCond(draft, change);
  if (every) draft.every = minutes(every);
  if (agentId && hasBot(agentId) && !draft.row) draft.agentId = agentId;
  if (then !== undefined) draft.then = wishOf(then);
  if (name) draft.name = short(name, NAME_LENGTH);
  draft.fault = '';
  saveWatches();
  refreshCard(draft);
  return draftOut(draft);
}

export function dropDraft(id: string) {
  const draft = drafts()[id];
  if (!draft) return;
  if (draft.status === 'ask') {
    draft.status = 'no';
    saveWatches();
    refreshCard(draft);
    if (!draft.row) forgetDraft(draft);
  }
  return { ok: true };
}

export function reopenDrafts() {
  for (const draft of Object.values(drafts())) {
    if (draft.status !== 'busy') continue;
    draft.status = 'ask';
    refreshCard(draft);
  }
}
