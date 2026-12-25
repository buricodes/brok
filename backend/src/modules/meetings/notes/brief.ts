import { listMeetings } from '../repository.ts';
import type { Meeting } from '../types.ts';
import { longWordsIn } from './words.ts';

const ALIKE_SHARE = 0.6;
const SMALL_GROUP = 5;
const MOST_OPEN = 2;

function areAlike(title: string, other: string) {
  const words = longWordsIn(title);
  const others = longWordsIn(other);
  const shared = words.filter(word => others.includes(word));
  return words.length > 0 && shared.length / Math.max(words.length, others.length) >= ALIKE_SHARE;
}

function hasSamePeople({ people }: Meeting, invited: string[]) {
  if (!invited.length || invited.length >= SMALL_GROUP) return false;
  const names = Object.values(people).map(name => name.toLowerCase());
  return invited.every(guest => names.some(name => guest.toLowerCase().includes(name)));
}

export function briefFor(title: string, invited: string[] = []) {
  const last = listMeetings().find(
    meeting => meeting.notes && (areAlike(meeting.title, title) || hasSamePeople(meeting, invited)),
  );
  if (!last) return null;
  const { line, next, todo } = last.notes!;
  const open = todo
    .filter(({ done }) => !done)
    .slice(0, MOST_OPEN)
    .map(({ who, task }) => `${who === 'you' ? 'You' : who}: ${task}`);
  return { id: last.id, last: line, open: open.join('. '), ready: next };
}
