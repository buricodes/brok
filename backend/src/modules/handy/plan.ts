import type { Plan, PlanItem } from '../../../../shared/handyCards.ts';
import * as Transcript from '../../lib/transcript.ts';
import { findSpot } from './findSpot.ts';
import { clockIn, linkIn, momentIn, phoneIn, reminderIn, short } from './given.ts';

const MOST_ITEMS = 8;
const LONGEST_TEXT = 1200;
const LONGEST = { words: 80, title: 80, detail: 140, address: 160, follow: 200 };

type GivenItem = Partial<Record<keyof PlanItem | 'remind', unknown>>;
export interface PlanRequest {
  text?: unknown;
  items?: GivenItem[];
}

function itemFrom(given: GivenItem): PlanItem {
  const words = short(given.words, LONGEST.words);
  const title = short(given.title, LONGEST.title) || words;
  const details = {
    time: clockIn(given.time),
    detail: short(given.detail, LONGEST.detail),
    address: short(given.address, LONGEST.address),
    phone: phoneIn(given.phone),
    link: linkIn(given.link),
    picture: linkIn(given.picture),
    start: momentIn(given.start),
    end: momentIn(given.end),
    follow: short(given.follow, LONGEST.follow),
    reminder: reminderIn(given.remind),
  };
  return { words, title, ...Object.fromEntries(Object.entries(details).filter(([, value]) => value)) };
}

function checkWords(text: string, list: PlanItem[]) {
  let from = 0;
  for (const { words } of list) {
    const found = words ? text.indexOf(words, from) : -1;
    if (found < 0)
      throw new Error(
        `The words “${words}” must be in the text exactly as written, and the items in the same order as in the text.`,
      );
    from = found + words.length;
  }
}

async function onTheMap(item: PlanItem): Promise<PlanItem> {
  const spot = item.address && (await findSpot(item.address));
  return spot ? { ...item, spot } : item;
}

export async function showPlan(agentId: string, { text, items = [] }: PlanRequest) {
  const written = short(text, LONGEST_TEXT);
  if (!written || !items.length) throw new Error('A plan needs its text and at least one item.');
  if (items.length > MOST_ITEMS) throw new Error(`Use at most ${MOST_ITEMS} items.`);
  const wanted = items.map(itemFrom);
  checkWords(written, wanted);
  const list: PlanItem[] = [];
  for (const item of wanted) list.push(await onTheMap(item));
  const plan: Plan = { text: written, list };
  Transcript.append(agentId, { kind: 'send-message', message: { type: 'plan-card', plan } });
  return 'The message is in this chat, with the plan beside it. Do not repeat any of it.';
}
