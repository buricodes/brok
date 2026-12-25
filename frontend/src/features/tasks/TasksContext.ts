import { createContext, useContext } from 'react';
import type { TaskActions } from './useTaskActions.ts';
import type { Team } from './team.ts';

interface TasksAround {
  team: Team;
  openTaskId: string | null;
  actions: TaskActions;
}

export const TasksContext = createContext<TasksAround | null>(null);

export function useTasks() {
  const around = useContext(TasksContext);
  if (!around) throw new Error('This part belongs on the Tasks page');
  return around;
}
