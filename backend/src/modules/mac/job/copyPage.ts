import { askHands } from '../hands.ts';
import { closedParts, mainPart } from '../page/mainPart.ts';
import { toMarkdown } from '../page/toMarkdown.ts';
import { fenced } from './describeScreen.ts';
import { lookQuickly } from './named.ts';
import { describeText } from './textFacts.ts';
import type { Job } from './types.ts';
import { noteWay } from './ways.ts';

const SETTLES_WITHIN_MS = 6000;
const EMPTY_AFTER_MS = 2500;
const LOOK_EVERY_MS = 250;
const PAGE_MS = 20_000;
const MOST_CLOSED = 12;
const LONGEST_NAME = 80;

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export interface GatheredPage {
  title: string;
  url: string;
  markdown: string;
  notes: string;
}

async function readOnce() {
  const page = await askHands('page', undefined, PAGE_MS);
  if (page.error) throw new Error(page.error);
  const main = page.root && mainPart(page.root);
  return { page, main, markdown: main ? toMarkdown(main, main.url || page.url) : '' };
}

async function readWhenStill(job: Job) {
  const startedAt = Date.now();
  const until = startedAt + SETTLES_WITHIN_MS;
  let seen = await readOnce();
  while (!job.stopped && Date.now() < until) {
    await pause(LOOK_EVERY_MS);
    const next = await readOnce();
    const isStill = next.markdown === seen.markdown && next.page.loaded !== false;
    seen = next;
    if (isStill && (next.markdown || Date.now() - startedAt >= EMPTY_AFTER_MS)) break;
  }
  return seen;
}

function describeClosed(closed: string[]) {
  if (!closed.length) return 'No closed sections were left on the page.';
  const names = closed.slice(0, MOST_CLOSED).map(name => `“${name.slice(0, LONGEST_NAME)}”`);
  const more = closed.length > MOST_CLOSED ? ` and ${closed.length - MOST_CLOSED} more` : '';
  return `Closed on the page, so what is inside them is not in it: ${names.join(', ')}${more}. Only if the goal needs them, open them and do this again.`;
}

export async function gatherPage(job: Job): Promise<GatheredPage> {
  if (job.unseen) await lookQuickly(job);
  const { page, main, markdown } = await readWhenStill(job);
  if (!markdown.trim())
    throw new Error('No text could be read from this window this way. Try read, or look at it.');
  const notes = [
    page.cut &&
      'The page was too long to read to the end, so the last part is missing. Say so in the report.',
    describeClosed(main ? closedParts(main) : []),
  ].filter(Boolean);
  return { title: page.title || '', url: page.url || '', markdown, notes: notes.join(' ') };
}

export async function copyPage(job: Job) {
  const { title, markdown, notes } = await gatherPage(job);
  job.copied = markdown;
  noteWay(job, { kind: 'copy' });
  return `kept the page with its formatting:\n${fenced([title, describeText(markdown), notes].filter(Boolean).join('\n'))}`;
}
