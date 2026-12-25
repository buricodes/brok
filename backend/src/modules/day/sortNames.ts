import { haiku } from '../memory/index.ts';
import { isCategory, isKnown } from './categories.ts';
import { appsOf } from './fullReport.ts';
import { memory, save } from './repository.ts';
import { forgetAllSegments, segmentsOf } from './segments.ts';
import { BROWSERS } from './sites.ts';
import { objectIn } from './written.ts';

const MOST_AT_ONCE = 40;
const SORT_NAMES = `Sort each app or website name into one category id: build (making things: code, design, writing work), learn (reading, docs, courses), talk (chat, email, calls), admin (files, settings, calendars, money, planning), watch (video and music), social (feeds), other (unclear or general web). Reply with JSON only: {"name": "id"}.`;

function unknownNames(day: string) {
  const { mine, cats } = memory();
  const isUnknown = (name: string) =>
    name !== 'Private' && !mine[name] && !isKnown(name) && !cats[name] && !BROWSERS.test(name);
  return Object.keys(appsOf(segmentsOf(day)))
    .filter(isUnknown)
    .slice(0, MOST_AT_ONCE);
}

export async function sortNewNames(day: string) {
  const names = unknownNames(day);
  if (!names.length) return;
  const answer = await haiku(SORT_NAMES, names.join('\n')).catch(() => '');
  const sorted = objectIn<Record<string, unknown>>(answer);
  const { cats } = memory();
  let isChanged = false;
  for (const name of names) {
    const category = sorted[name];
    if (!isCategory(category)) continue;
    cats[name] = category;
    isChanged = true;
  }
  if (!isChanged) return;
  save();
  forgetAllSegments();
}
