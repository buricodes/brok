import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Board } from '@shared/tasks.ts';
import { crewFace, focusOn, type Page } from './motion/find.ts';
import { bounce, wave } from './motion/play.ts';
import { botOf, type Team } from './team.ts';
import { useBoard } from './useBoard.ts';
import { useControls, type TasksControls } from './useControls.ts';
import { isAwake, useEverySecond } from './useEverySecond.ts';
import { useNewTask } from './useNewTask.ts';
import { useOpenTask } from './useOpenTask.ts';
import { useBoardMotion } from './usePageMotion.ts';
import { useTaskActions, type OutsideActions, type TaskActions } from './useTaskActions.ts';

export interface TasksPageProps extends OutsideActions {
  lookUpTeam: () => Team;
  onReady: (controls: TasksControls | null) => void;
}

export function useTasksPage(props: TasksPageProps) {
  const { lookUpTeam, onReady, onNotice } = props;
  const page = useRef<HTMLDivElement>(null);
  const [team, setTeam] = useState(lookUpTeam);
  const [undoable, setUndoable] = useState<{ id: string; since: number } | null>(null);
  const lookAgain = () => setTeam(lookUpTeam());
  const { view, tab, openTaskId, closeTask, leaveBefore } = useOpenTask(page);
  const { board, refresh, tryAgain } = useBoard({ beforeChange });
  const taskActions = useTaskActions({
    ...props,
    refresh,
    closeTask,
    onFinished: id => setUndoable({ id, since: Date.now() }),
    nameOf: botId => botOf(team, botId).name,
  });
  const { handedOver, handOver, onLanded, chooseBot, giveJob } = useNewTask(page, {
    mainBot: team.mainBot,
    refresh,
    sendTask: taskActions.handOver,
    onPicking: lookAgain,
    onNotice,
  });
  const { rememberPlaces } = useBoardMotion(page, board, tab, handedOver?.id ?? null);

  async function beforeChange(old: Board, next: Board) {
    if (!page.current) return;
    lookAgain();
    await leaveBefore(old, next);
    rememberPlaces();
  }

  const actions: TaskActions = {
    ...taskActions,
    closeTask,
    chooseBot,
    giveJob,
    openTask: view.openTask,
    toggleTask: id => (view.state.openTaskId === id ? void closeTask() : view.openTask(id)),
    replyTo: id => {
      flushSync(() => view.openTask(id));
      focusOn(page, '[data-tell]');
    },
    hopInCrew: (botId, height) => {
      if (page.current) void bounce(crewFace(page.current, botId), height);
    },
  };

  useControls(
    {
      refresh,
      openTask: view.openTask,
      closeTask: async id => {
        if (view.state.openTaskId === id) await closeTask();
      },
      finish: taskActions.finish,
    },
    onReady,
  );

  const isPaused = useEverySecond(count => {
    if (isAwake() && count % 7 === 5) waveFromWaitingBot(page, Math.floor(count / 7));
    if (count % 5 === 0 && board?.tasks.some(({ live }) => live)) void refresh();
  });

  return {
    page,
    view: { tab, showTab: view.showTab, isPaused },
    around: { team, openTaskId, actions },
    board,
    openTask: board?.tasks.find(({ id }) => id === openTaskId),
    landing: {
      task: board?.tasks.find(({ id }) => id === handedOver?.id),
      from: handedOver?.from,
      onLanded,
    },
    undo: {
      since: undoable?.since,
      onGone: () => setUndoable(null),
      onUndo: () => {
        setUndoable(null);
        if (undoable) taskActions.move('undo', undoable.id);
      },
    },
    handOver,
    tryAgain,
  };
}

function waveFromWaitingBot(page: Page, turn: number) {
  const faces = page.current?.querySelectorAll('[data-asking] > [data-face]');
  if (faces?.length) wave(faces[turn % faces.length]);
}
