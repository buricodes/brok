import { useEffect, useMemo, useReducer, useState } from 'react';
import type { Routine } from '@shared/routines.ts';
import { useRoutineActions } from './routine/useRoutineActions.ts';
import type { RoutinesPageProps } from './RoutinesPage.tsx';
import { makeTools } from './tools.ts';
import { useRoutinesData } from './useRoutinesData.ts';
import { useWatchActions } from './watch/useWatchActions.ts';

const REDRAW_MS = 30_000;

interface Editing {
  id: number;
  routine: Routine | null;
}

function useFreshTimes() {
  const [, redraw] = useReducer((count: number) => count + 1, 0);
  useEffect(() => {
    const timer = setInterval(redraw, REDRAW_MS);
    return () => clearInterval(timer);
  }, []);
}

export function useRoutinesPage(props: RoutinesPageProps) {
  const { team, onSay, onOpenChat, onTakeOver, onOpenApps, onNote } = props;
  const [agentId, setAgentId] = useState(props.asked.agentId);
  const [editing, setEditing] = useState<Editing | null>(null);
  const data = useRoutinesData(agentId);
  const { bots, mainBot } = team();
  const tools = useMemo(
    () => makeTools({ bots, mainBot }, { onSay, onOpenChat, onTakeOver, onOpenApps, onNote }),
    [bots, mainBot, onSay, onOpenChat, onTakeOver, onOpenApps, onNote],
  );
  useFreshTimes();

  return {
    ...data,
    tools,
    agentId,
    setAgentId,
    editing,
    edit: (routine: Routine | null) => setEditing(last => ({ id: (last?.id ?? 0) + 1, routine })),
    stopEditing: () => setEditing(null),
    routineActions: useRoutineActions(data, tools),
    watchActions: useWatchActions(data, tools),
  };
}
export type RoutinesPageState = ReturnType<typeof useRoutinesPage>;
