import type { NextMeeting } from '@shared/meetings.ts';
import { clockOf } from '@/lib/times.ts';

const MOST_NAMES = 4;

export function whenInWords(start: number, now: number) {
  const minutes = Math.round((start - now) / 60_000);
  if (minutes <= 0) return 'Now';
  if (minutes >= 60) return `Next, at ${clockOf(start)}`;
  return `Next, in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
}

function placeInWords(where: string) {
  if (/meet\.google/.test(where)) return ' on Google Meet';
  if (/zoom\./.test(where)) return ' on Zoom';
  if (/teams\./.test(where)) return ' on Teams';
  return where && !/^https?:/.test(where) ? ` in ${where}` : '';
}

function namesInWords(names: string[]) {
  if (!names.length) return '';
  const more = names.length - MOST_NAMES;
  return `, with ${names.slice(0, MOST_NAMES).join(', ')}${more > 0 ? ` and ${more} more` : ''}`;
}

export const detailsInWords = ({ start, end, where, who }: NextMeeting) =>
  `${clockOf(start)} to ${clockOf(end)}${placeInWords(where)}${namesInWords(who)}`;

export function briefLines({ brief }: NextMeeting) {
  if (!brief) return [];
  const lines = [
    { title: 'Last time', text: brief.last },
    { title: 'Still open', text: brief.open },
    { title: 'Be ready for', text: brief.ready },
  ];
  return lines.filter(({ text }) => text);
}
