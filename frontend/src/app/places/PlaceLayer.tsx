import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn.ts';
import { enter } from '@/lib/enter.ts';
import { useStore } from '@/lib/Store.ts';
import { Part } from '../Part.tsx';
import { placeStore, type OpenPlace, type PlaceName } from '../state/place.ts';
import { AboutPlace } from './aboutPlace.tsx';
import { BrainPlace, DayPlace, InboxPlace } from './frames.tsx';
import { FreshPlace, FriendPlace, HirePlace, ReadyPlace, SharePlace, SkillPlace } from './botPlaces.tsx';
import { LibraryPlace, PagesPlace } from './madePlaces.tsx';
import { MeetingPlace, RoutinesPlace, TasksPlace } from './workPlaces.tsx';
import type { PlaceProps } from './placeProps.ts';

const PLACES: Record<Exclude<PlaceName, 'chat'>, (props: PlaceProps) => ReactNode> = {
  inbox: InboxPlace,
  day: DayPlace,
  brain: BrainPlace,
  tasks: TasksPlace,
  hire: HirePlace,
  ready: ReadyPlace,
  share: SharePlace,
  friend: FriendPlace,
  pages: PagesPlace,
  library: LibraryPlace,
  meeting: MeetingPlace,
  routines: RoutinesPlace,
  skill: SkillPlace,
  fresh: FreshPlace,
  about: AboutPlace,
};
const FILLS_THE_WINDOW: PlaceName[] = ['inbox', 'day', 'brain', 'tasks', 'meeting'];
const COMES_IN_BY_ITSELF: PlaceName[] = ['tasks', 'library', 'skill', 'fresh'];

const isOpenPage = ({ name, options }: OpenPlace) => name === 'pages' && !!options.item;

export function PlaceLayer() {
  const place = useStore(placeStore);
  const box = useRef<HTMLDivElement>(null);
  const { name, options, opening } = place;
  const comesInByItself = COMES_IN_BY_ITSELF.includes(name) || isOpenPage(place);
  useLayoutEffect(() => {
    if (!comesInByItself) enter(box.current);
  }, [opening, comesInByItself]);
  if (name === 'chat') return null;
  const Screen = PLACES[name];
  const isFrame = FILLS_THE_WINDOW.includes(name) || isOpenPage(place);
  return (
    <div
      ref={box}
      id="page"
      key={opening}
      className={cn('min-h-0 flex-1', isFrame ? 'overflow-hidden' : 'overflow-auto pt-64 pb-24')}
    >
      <Part name={`The ${name} page`}>
        <Screen options={options} />
      </Part>
    </div>
  );
}
