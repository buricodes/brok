import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import type { Meeting } from '@shared/meetings.ts';
import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';
import { wait } from '@/lib/wait.ts';
import { readMeeting, useMeetingChanges } from '../meetingData.ts';
import { useTools } from '../tools.ts';
import type { NotesPlace } from '../useMeetingPlace.ts';
import { glideFrom, placesIn } from './glide.ts';

const HELD_MS = 90;
const OPENING_MS = 1200;

export type Stage = 'settled' | 'fresh' | 'held';

export function useReveal(meeting: Meeting, place: NotesPlace) {
  const { keeper } = useTools();
  const { replace } = useMeetingChanges(meeting.id);
  const [stage, setStage] = useState<Stage>(place.comesFrom ? 'fresh' : 'settled');
  const page = useRef<HTMLDivElement>(null);
  const before = useRef(place.comesFrom);
  const isWriting = meeting.state === 'writing';

  useLayoutEffect(() => {
    if (before.current) glideFrom(before.current, page.current);
    before.current = undefined;
  }, [isWriting]);

  async function look() {
    const written = await readMeeting(meeting.id).catch(() => null);
    if (!written || written.state === 'writing' || !page.current) return;
    const isHeld = !!written.notes && !prefersLessMotion();
    before.current = placesIn(page.current);
    setStage(isHeld ? 'held' : written.notes ? 'fresh' : 'settled');
    replace(written);
    if (!isHeld) return;
    await wait(HELD_MS);
    setStage('fresh');
    await wait(OPENING_MS);
    setStage('settled');
  }

  const lookIfWriting = useEffectEvent(() => {
    if (isWriting) void look();
  });
  const lookOnceStopped = useEffectEvent(() => {
    if (place.justStopped && !isWriting) void look();
  });
  useEffect(() => keeper.listen(event => event.kind === 'news' && lookIfWriting()), [keeper]);
  useEffect(() => queueMicrotask(() => lookOnceStopped()), []);

  return { page, stage, settle: () => setStage('settled') };
}
