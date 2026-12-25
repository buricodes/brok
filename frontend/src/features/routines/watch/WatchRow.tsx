import { useRef } from 'react';
import type { Watch } from '@shared/watches.ts';
import { Face } from '@/components/Face.tsx';
import { cn } from '@/lib/cn.ts';
import { useStore } from '@/lib/Store.ts';
import { desk } from '../Desk.ts';
import { Drawer } from '../Drawer.tsx';
import { usePageTools } from '../tools.ts';
import { foldAway } from './foldAway.ts';
import { LooksLine } from './LooksLine.tsx';
import type { WatchActions } from './useWatchActions.ts';
import { WatchDetails } from './WatchDetails.tsx';
import { WatchKind } from './WatchKind.tsx';
import { statusOf } from './watchWords.ts';

const TONES = { changed: 'text-pink-mid', wrong: 'text-amber' };

export function WatchRow({ watch, actions }: { watch: Watch; actions: WatchActions }) {
  const row = useRef<HTMLDivElement>(null);
  const { botOf, mainBot } = usePageTools();
  const isOpen = useStore(desk).openWatch === watch.id;
  const { text, tone } = statusOf(watch);
  return (
    <div ref={row} data-watch-row={watch.id} className="animate-settle border-b border-rule">
      <button
        type="button"
        data-row-line
        aria-expanded={isOpen}
        onClick={() => desk.toggleWatch(watch.id)}
        className="group/line grid min-h-72 w-full grid-cols-[38px_minmax(0,1fr)_148px] items-center gap-14 rounded-segment py-10 ample:grid-cols-[38px_minmax(0,1fr)_192px_150px]"
      >
        <Face
          bot={botOf(watch.agentId)}
          mainBot={mainBot}
          size={38}
          className={cn(
            'transition-[scale] duration-260 ease-out group-hover/line:scale-106',
            watch.busy && 'animate-glance',
            !watch.on && 'opacity-45',
          )}
        />
        <span className="min-w-0">
          <b className="flex items-center gap-8 font-strong">
            <WatchKind watch={watch} />
            <span className="truncate">{watch.name}</span>
          </b>
          <small className="block truncate text-note text-dim">{`${watch.where ?? ''}, ${watch.often}`}</small>
        </span>
        <LooksLine marks={watch.marks} lastAt={watch.lastAt} isLooking={watch.busy} isPaused={!watch.on} />
        <span
          className={cn(
            'text-end text-note transition-[color] duration-200 ease-[ease]',
            tone ? TONES[tone] : 'text-dim',
            watch.busy && 'motion-reduce:opacity-70',
          )}
        >
          {text}
        </span>
      </button>
      <Drawer isOpen={isOpen}>
        <WatchDetails watch={watch} actions={actions} onFold={() => foldAway(row.current)} />
      </Drawer>
    </div>
  );
}
