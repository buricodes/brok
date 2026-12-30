import { useRef, type KeyboardEvent } from 'react';
import { cn } from '@/lib/cn.ts';
import { Confetti } from './Confetti.tsx';
import { FinishedTasks } from './FinishedTasks.tsx';
import { HandOver } from './HandOver.tsx';
import { Landing } from './Landing.tsx';
import { OpenTasks } from './OpenTasks.tsx';
import { TaskPanel } from './panel/TaskPanel.tsx';
import { EMPTY_BOARD } from './sorting.ts';
import { TasksContext } from './TasksContext.ts';
import { TasksHeading } from './TasksHeading.tsx';
import { Undo } from './Undo.tsx';
import { WaitingTasks } from './WaitingTasks.tsx';
import { usePanelMotion, useTabMotion } from './usePageMotion.ts';
import { useTasksPage, type TasksPageProps } from './useTasksPage.ts';

const PAGE = cn(
  'relative grid h-full calm-if-asked overflow-hidden bg-page text-option',
  '[&_:is(button,a):focus-visible]:outline-2 [&_:is(button,a):focus-visible]:outline-offset-2',
  '[&_:is(button,a):focus-visible]:outline-pink-soft',
);

export function TasksPage(props: TasksPageProps) {
  const { page, view, around, board, openTask, landing, undo, handOver, tryAgain } = useTasksPage(props);
  const list = useRef<HTMLDivElement>(null);
  const column = useRef<HTMLDivElement>(null);
  useTabMotion(page, list, view.tab);
  usePanelMotion(page, column, openTask?.id ?? null);

  function closeOnEscape(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !openTask) return;
    event.stopPropagation();
    void around.actions.closeTask();
  }

  return (
    <TasksContext value={around}>
      <div
        ref={page}
        onKeyDown={closeOnEscape}
        className={cn(
          PAGE,
          openTask ? 'grid-cols-1 double:grid-cols-task-open' : 'grid-cols-1',
          view.isPaused && 'all-paused',
        )}
      >
        <div
          ref={list}
          className={cn('min-h-0 overflow-auto overscroll-contain', openTask && 'max-double:hidden')}
        >
          <div ref={column} className="mx-auto max-w-tasks px-22 pt-44 pb-96 double:px-32">
            <TasksHeading board={board} tab={view.tab} onShowTab={view.showTab} />
            {view.tab === 'open' && <HandOver board={board ?? EMPTY_BOARD} onHandOver={handOver} />}
            <div data-list>
              {!board && <WaitingTasks onTryAgain={() => void tryAgain()} />}
              {board && view.tab === 'done' && <FinishedTasks board={board} />}
              {board && view.tab === 'open' && <OpenTasks board={board} />}
            </div>
          </div>
        </div>
        {openTask && <TaskPanel task={openTask} />}
        {landing.task && landing.from && (
          <Landing
            key={landing.task.id}
            task={landing.task}
            from={landing.from}
            onLanded={landing.onLanded}
          />
        )}
        <Confetti />
        {undo.since && <Undo key={undo.since} onUndo={undo.onUndo} onGone={undo.onGone} />}
      </div>
    </TasksContext>
  );
}
