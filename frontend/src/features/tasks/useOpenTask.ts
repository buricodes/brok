import { useState } from 'react';
import type { Board } from '@shared/tasks.ts';
import { useStore } from '@/lib/Store.ts';
import type { Page } from './motion/find.ts';
import { play } from './motion/play.ts';
import { sendOff } from './motion/sendOff.ts';
import { TasksView } from './view.ts';

const MOST_SENT_OFF = 3;

const justFinished = (old: Board, next: Board) => {
  const unfinished = new Set(old.tasks.filter(({ state }) => state !== 'done').map(({ id }) => id));
  return next.tasks.filter(({ id, state }) => state === 'done' && unfinished.has(id)).map(({ id }) => id);
};

export function useOpenTask(page: Page) {
  const [view] = useState(() => new TasksView());
  const shown = useStore(view);

  async function closeTask() {
    if (!view.state.openTaskId) return;
    await play(
      page.current?.querySelector('[data-panel]'),
      [
        { transform: 'none', opacity: 1 },
        { transform: 'translateX(40px)', opacity: 0 },
      ],
      { duration: 160, easing: 'ease-in' },
    );
    view.openTask(null);
  }

  async function leaveBefore(old: Board, next: Board) {
    if (view.state.tab === 'open') await sendOffFinished(justFinished(old, next));
    const isGone = !next.tasks.some(({ id }) => id === view.state.openTaskId);
    if (view.state.openTaskId && isGone) view.openTask(null);
  }

  async function sendOffFinished(ids: string[]) {
    if (ids.some(id => id === view.state.openTaskId)) await closeTask();
    const leaving = ids.slice(0, MOST_SENT_OFF).map(id => page.current && sendOff(page.current, id));
    await Promise.all(leaving);
  }

  return { view, ...shown, closeTask, leaveBefore };
}
