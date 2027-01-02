import type { Meeting } from '@shared/meetings.ts';
import { dayOf, lengthInWords } from '../words.ts';
import { clockOf } from '@/lib/times.ts';

export const nothingWasHeard = ({ fault }: Meeting) => /heard/.test(fault);

export function detailsInWords({ at, secs, people }: Meeting) {
  const names = Object.values(people);
  const company = names.length ? `, with ${names.join(' and ')}` : '';
  return `${dayOf(at)}, ${clockOf(at)}, ${lengthInWords(secs)}${company}`;
}

export function legendFor({ missing, state, fault, mine, audio, lines }: Meeting) {
  if (missing)
    return 'Brok lost the line for part of this meeting, so some words are missing here. The recording has all of it.';
  if (state === 'writing') return 'These are your own words. Brok is adding the rest.';
  if (fault) return fault;
  const colours = mine.length ? 'White is what you wrote. Grey is what Brok added. ' : '';
  const written = lines.length ? 'Press a time to read what was said.' : '';
  return colours + (audio ? 'Press a time to hear it.' : written);
}

export const plainNotes = ({ title, at, notes }: Meeting) =>
  [
    `${title}, ${dayOf(at)}`,
    ...(notes?.sections ?? []).map(
      section => `${section.title}\n${section.rows.map(row => `• ${row.text}`).join('\n')}`,
    ),
  ].join('\n\n');

export function lineAt(lines: Meeting['lines'], at: number) {
  const next = lines.findIndex(line => line.at > at + 0.5);
  return next < 0 ? lines.length - 1 : Math.max(0, next - 1);
}
