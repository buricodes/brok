import { now } from '../../../lib/store.ts';
import { changed } from '../changes.ts';
import { saveMeetings } from '../repository.ts';
import type { LiveChanges } from '../types.ts';
import { current, getCurrent } from './current.ts';

const LONGEST_PAD = 20_000;
const LONGEST_TITLE = 120;
const KINDS = ['meeting', 'one', 'interview'];
const SWITCHES = ['mic', 'call', 'paused'] as const;

export function change(changes: LiveChanges) {
  const live = getCurrent();
  const { meeting } = live;
  const { pad, title, kind, paused, hears } = changes;
  if (pad !== undefined) meeting.pad = String(pad).slice(0, LONGEST_PAD);
  if (title !== undefined) meeting.title = String(title).trim().slice(0, LONGEST_TITLE);
  if (KINDS.includes(kind as string)) meeting.kind = kind as string;
  if (paused === false && live.paused) {
    live.heardAt = now();
    live.audioAt = live.heardAt;
  }
  for (const name of SWITCHES) {
    if (changes[name] === undefined) continue;
    live[name] = !!changes[name];
    meeting[name] = live[name];
  }
  if (hears) live.hears = { ...live.hears, ...hears };
  saveMeetings();
  changed();
}

export function mark() {
  const live = current();
  if (!live) return;
  live.meeting.marks.push(Math.floor(live.meeting.secs));
  saveMeetings();
  changed();
}
