import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import type { Routine } from '@shared/routines.ts';
import type { Watch } from '@shared/watches.ts';
import { desk } from './Desk.ts';
import type { RoutinesPageState } from './useRoutinesPage.ts';

export interface Asked {
  agentId: string;
  item?: string;
  routine?: string;
}

export interface PageHandle {
  watches: Watch[];
  routines: Routine[];
  show: (asked: Asked) => void;
  reload: () => Promise<unknown>;
  lookNow: (watch: Watch) => Promise<void>;
  pauseWatch: (watch: Watch) => Promise<void>;
  runRoutine: (routine: Routine) => Promise<void>;
  pauseRoutine: (routine: Routine) => Promise<void>;
}

function openAsked({ item, routine }: Asked) {
  if (item) desk.change({ openWatch: item });
  if (routine) desk.change({ openRoutine: routine });
}

export function usePageHandle(
  page: RoutinesPageState,
  box: RefObject<HTMLElement | null>,
  asked: Asked,
  onPage: (page: PageHandle) => void,
) {
  const item = useRef(asked.item);

  useEffect(() => openAsked(asked), [asked]);

  useEffect(() => {
    if (!page.isShown) return;
    onPage({
      watches: page.watches,
      routines: page.routines,
      reload: page.reload,
      lookNow: page.watchActions.lookNow,
      pauseWatch: page.watchActions.pause,
      runRoutine: page.routineActions.run,
      pauseRoutine: page.routineActions.pause,
      show(next) {
        item.current = next.item;
        openAsked(next);
        page.setAgentId(next.agentId);
        if (next.agentId === page.agentId) void page.reload();
      },
    });
  });

  useEffect(() => {
    if (page.problem) page.tools.onNote(page.problem);
  }, [page.problem, page.tools]);

  useLayoutEffect(() => {
    if (!page.isShown || !item.current) return;
    box.current
      ?.querySelector(`[data-watch-row="${CSS.escape(item.current)}"]`)
      ?.scrollIntoView({ block: 'center' });
    item.current = undefined;
  });
}
