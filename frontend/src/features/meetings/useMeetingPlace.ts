import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Meeting, MeetingsHome } from '@shared/meetings.ts';
import { wordsOf } from '@/lib/saving.ts';
import { useLiveNow, type MeetingEvent } from './liveKeeper.ts';
import { HOME, homeQuery, keepMeeting, readMeeting } from './meetingData.ts';
import type { Places } from './notes/glide.ts';
import { recording } from './recording.ts';
import type { MeetingTools } from './tools.ts';

export interface NotesPlace {
  page: 'notes';
  id: string;
  comesFrom?: Places;
  justStopped?: boolean;
}
export type Place = { page: 'home' } | { page: 'live'; justStarted?: boolean } | NotesPlace;

interface PlaceOptions {
  item?: string;
  tools: MeetingTools;
  onHome: (home: MeetingsHome) => void;
}

const AT_HOME: Place = { page: 'home' };

export function useMeetingPlace({ item, tools, onHome }: PlaceOptions) {
  const { keeper, onNotice } = tools;
  const queries = useQueryClient();
  const isLive = !!useLiveNow(keeper).live;
  const [place, setPlace] = useState<Place>(() => (isLive ? { page: 'live' } : AT_HOME));
  const [wasLive, setWasLive] = useState(isLive);
  const isStopping = useRef(false);
  const { data: home, dataUpdatedAt: loadedAt } = useQuery(homeQuery(onHome));

  if (wasLive !== isLive) {
    setWasLive(isLive);
    if (isLive && place.page === 'home') setPlace({ page: 'live' });
  }

  async function show(id: string, at?: number, comesFrom?: Places) {
    keepMeeting(queries, await readMeeting(id));
    recording.quiet();
    if (at !== undefined) recording.moveTo(at);
    setPlace({ page: 'notes', id, comesFrom });
  }
  const tryTo = (job: Promise<unknown>) => job.catch(problem => onNotice(wordsOf(problem)));
  const reloadHome = () => queries.invalidateQueries({ queryKey: HOME });

  const hear = useEffectEvent((event: MeetingEvent) => {
    if (event.kind === 'open') return void tryTo(show(event.id));
    if (event.ended && place.page === 'live') {
      if (!isStopping.current) void tryTo(show(event.ended, undefined, new Map()));
    } else if (!keeper.read().live && place.page === 'home') void reloadHome();
  });
  useEffect(() => keeper.listen(event => hear(event)), [keeper]);

  const start = useEffectEvent(async () => {
    await queries.fetchQuery(homeQuery(onHome));
    if (item) await show(item);
  });
  useEffect(() => {
    queueMicrotask(() => start().catch(problem => onNotice(wordsOf(problem))));
  }, [onNotice]);

  return {
    place,
    home,
    loadedAt,
    show,
    isStopping,
    reloadHome,
    goHome: () => {
      recording.quiet();
      setPlace(AT_HOME);
      void reloadHome();
    },
    goLive: (justStarted?: boolean) => {
      recording.quiet();
      setPlace({ page: 'live', justStarted });
    },
    showStopped: (meeting: Meeting, comesFrom: Places) => {
      recording.quiet();
      keepMeeting(queries, meeting);
      keeper.end();
      setPlace({ page: 'notes', id: meeting.id, comesFrom, justStopped: true });
    },
  };
}

export type MeetingPlace = ReturnType<typeof useMeetingPlace>;
