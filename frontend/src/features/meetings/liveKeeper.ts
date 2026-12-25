import { useSyncExternalStore } from 'react';
import type { LiveMeeting, SpokenLine } from '@shared/meetings.ts';

export interface LiveNow {
  live: LiveMeeting | null;
  lines: SpokenLine[];
  seenAt: number;
}

export type MeetingEvent = { kind: 'news'; ended: string } | { kind: 'open'; id: string };

export interface LiveKeeper {
  read: () => LiveNow;
  subscribe: (read: () => void) => () => void;
  listen: (listener: (event: MeetingEvent) => void) => () => void;
  change: (part: Partial<LiveMeeting>) => void;
  begin: (live: LiveMeeting) => void;
  end: () => void;
}

export const useLiveNow = (keeper: LiveKeeper) => useSyncExternalStore(keeper.subscribe, keeper.read);

const notAskedYet = ({ hears }: LiveMeeting) => hears.mic === null && hears.call === null;
export const hearsNothing = ({ hears }: LiveMeeting) => hears.mic === false && !hears.call;

export function secondsAt({ live, seenAt }: LiveNow, now: number) {
  if (!live) return 0;
  const standsStill = live.paused || notAskedYet(live) || hearsNothing(live);
  return live.secs + (standsStill ? 0 : Math.max(0, now - seenAt) / 1000);
}
