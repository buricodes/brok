import { vi } from 'vitest';
import type { LiveMeeting, Meeting, MeetingsHome } from '@shared/meetings.ts';
import type { LiveKeeper, LiveNow, MeetingEvent } from './liveKeeper.ts';

export const ATTACK = '<img src=x onerror=alert(1)>';

const promise = {
  id: 't0',
  task: `Send ${ATTACK}`,
  who: 'you',
  when: 'Friday',
  at: 5,
  bot: 'nova',
  given: '',
  done: false,
};

export const MEETING: Meeting = {
  id: 'tea',
  title: 'Tea',
  at: 0,
  secs: 60,
  state: 'done',
  line: `Line ${ATTACK}`,
  people: { c1: ATTACK },
  mine: ['my note'],
  fault: '',
  mail: null,
  audio: true,
  missing: false,
  lines: [{ key: 'c1', at: 2, end: 4, text: `Hello ${ATTACK}`, who: ATTACK }],
  notes: {
    todo: [promise],
    sections: [
      {
        key: 'todo',
        title: 'To do',
        rows: [
          { mine: 0, text: 'my note', at: 2 },
          { mine: null, text: `Added ${ATTACK}`, at: 3, todo: 't0' },
        ],
      },
    ],
  },
};

export const HOME: MeetingsHome = {
  live: null,
  list: [MEETING],
  todo: [{ ...promise, meet: 'tea', title: 'Tea', day: 0 }],
  next: null,
  today: [],
  visit: null,
  settings: { auto: false, keepAudio: true, calendar: true, canHear: true, mac: true },
};

export const LIVE: LiveMeeting = {
  id: 'now',
  title: '',
  kind: 'meeting',
  secs: 60,
  marks: [],
  pad: '',
  paused: false,
  mic: true,
  call: true,
  hears: { mic: true, call: null },
  host: 'window',
  visit: null,
  trouble: '',
  from: 0,
  lines: [],
};

export function standInKeeper(live: LiveMeeting | null = null) {
  let now: LiveNow = { live, lines: live?.lines ?? [], seenAt: Date.now() };
  const readers = new Set<() => void>();
  const listeners = new Set<(event: MeetingEvent) => void>();
  const set = (next: LiveMeeting | null) => {
    now = { live: next, lines: next?.lines ?? [], seenAt: Date.now() };
    readers.forEach(read => read());
  };
  const addTo =
    <One,>(group: Set<One>) =>
    (one: One) => {
      group.add(one);
      return () => void group.delete(one);
    };
  const keeper: LiveKeeper = {
    read: () => now,
    subscribe: addTo(readers),
    listen: addTo(listeners),
    change: vi.fn(part => now.live && set({ ...now.live, ...part })),
    begin: vi.fn(set),
    end: vi.fn(() => set(null)),
  };
  const news = (next: LiveMeeting | null) => {
    const ended = (!next && now.live?.id) || '';
    set(next);
    listeners.forEach(listen => listen({ kind: 'news', ended }));
  };
  return { keeper, news };
}
