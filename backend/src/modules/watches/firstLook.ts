import { now } from '../../lib/store.ts';
import * as Platform from '../../lib/platform.ts';
import * as WebRead from '../webRead/index.ts';
import * as Changes from './changes/index.ts';
import { readInWindow, readQuickly } from './reading/index.ts';
import { writePicture } from './repository.ts';
import type { PagePart, QuickReading, WatchDraft, WindowReading } from './types.ts';

interface WindowLook {
  page?: WindowReading;
  fault?: WebRead.Fault;
}
type QuickPage = QuickReading & { doc: WebRead.PageNode };

const FINAL = ['local', 'gone', 'offline'];
const MOST_OFFERED = 6;
const MISSED_LENGTH = 120;
const ALIKE = 0.15;

async function lookInWindow(draft: WatchDraft, find?: string): Promise<WindowLook> {
  if (!Platform.MAC) return {};
  try {
    return { page: await readInWindow(draft, { parts: true, find }) };
  } catch (error) {
    if (!(error instanceof WebRead.Fault)) return {};
    if (FINAL.includes(error.kind)) throw error;
    return { fault: error };
  }
}

async function lookQuickly(draft: WatchDraft, { page, fault }: WindowLook) {
  try {
    return await readQuickly(draft);
  } catch (error) {
    if (!page) throw fault || error;
    return null;
  }
}

const isPage = (reading: QuickReading): reading is QuickPage => !reading.items && !!reading.doc;

function keepList(draft: WatchDraft, { items, text, title }: QuickReading) {
  Object.assign(draft, { how: 'quick', items, text, parts: [], part: '', title, picture: false });
}

function keepWindow(draft: WatchDraft, page: WindowReading) {
  draft.parts = page.parts;
  draft.part = page.part || '';
  draft.sig = page.sig || '';
  draft.text = page.text;
  draft.title = page.title;
  if (!page.picture) return;
  writePicture(draft.id, page.picture);
  draft.picture = true;
  draft.shot = now();
}

function partSaying(parts: Required<PagePart>[], find?: string) {
  const wanted = String(find || '')
    .toLowerCase()
    .trim();
  if (!wanted) return undefined;
  const exact = parts.find(({ text }) => text.toLowerCase() === wanted);
  const around = parts.filter(({ text }) => text.toLowerCase().includes(wanted));
  return exact || around.sort((one, other) => one.text.length - other.text.length)[0];
}

function worthOffering(parts: Required<PagePart>[], chosen?: Required<PagePart>) {
  const prices = parts.filter(({ text }) => Changes.isMoney(text));
  const headings = parts.filter(({ tag }) => /^h[1-3]$/.test(tag));
  return [...new Set([...(chosen ? [chosen] : []), ...prices, ...headings])]
    .slice(0, MOST_OFFERED)
    .map(({ path, text, sig }) => ({ path, text, sig }));
}

function keepPage(draft: WatchDraft, { doc, title }: QuickPage, find?: string) {
  const parts = WebRead.partsOf(doc);
  const chosen = partSaying(parts, find);
  draft.part = chosen?.path || '';
  draft.sig = chosen?.sig || '';
  draft.title = title;
  draft.picture = false;
  draft.parts = worthOffering(parts, chosen);
  draft.text = WebRead.textOf(WebRead.at(doc, draft.part) || WebRead.at(doc, ''));
}

function isAlike(quick: string, seen: string, part?: string) {
  if (quick === seen) return true;
  if (part) return false;
  const { gone, added } = Changes.differ(quick, seen);
  return gone.length + added.length <= seen.split('\n').length * ALIKE;
}

function canReadQuickly({ part, text }: WatchDraft, page: QuickPage | null) {
  const node = page && WebRead.at(page.doc, part);
  return !!node && isAlike(WebRead.textOf(node), text!, part);
}

async function lookBothWays(draft: WatchDraft, find?: string) {
  const inWindow = await lookInWindow(draft, find);
  const quick = await lookQuickly(draft, inWindow);
  if (quick && !isPage(quick)) return keepList(draft, quick);
  if (inWindow.page?.parts?.length) keepWindow(draft, inWindow.page);
  else if (quick) keepPage(draft, quick, find);
  else throw new WebRead.Fault('fail', 'The page did not answer.');
  if (find && !draft.part) draft.missed = String(find).slice(0, MISSED_LENGTH);
  draft.how = canReadQuickly(draft, quick) || !inWindow.page ? 'quick' : 'window';
}

export async function firstLook(draft: WatchDraft, find?: string) {
  try {
    await lookBothWays(draft, find);
  } catch (error) {
    if ((error as WebRead.Fault).kind !== 'gone') throw error;
    throw new WebRead.Fault('gone', 'That page could not be found. Check the link.');
  }
}
