import { boardSchema, type Board } from '@shared/tasks.ts';
import type { TasksControls } from '@/features/tasks/index.ts';
import { callBrok } from '@/lib/api.ts';
import { wait } from '@/lib/wait.ts';
import { queries } from '../queries.ts';

const AFTER_A_PROBLEM_MS = 400;
const NEWS_WAIT_MS = { shown: 60, away: 900 };

export const boardQuery = {
  queryKey: ['tasks'],
  queryFn: () => callBrok('board', {}, boardSchema),
  staleTime: 0,
};

let controls: TasksControls | null = null;
let asking: Promise<void> | null = null;
let isAskedAgain = false;
let newsTimer = 0;

async function askUntilSettled() {
  do {
    isAskedAgain = false;
    await queries.fetchQuery(boardQuery).catch(() => wait(AFTER_A_PROBLEM_MS));
  } while (isAskedAgain);
}

export const tasksPage = {
  ready: (given: TasksControls | null) => void (controls = given),
  controls: () => controls,
  find: (id?: string) => queries.getQueryData<Board>(boardQuery.queryKey)?.tasks.find(task => task.id === id),
  refresh() {
    if (controls) return controls.refresh();
    if (asking) isAskedAgain = true;
    asking ??= askUntilSettled().finally(() => (asking = null));
    return asking;
  },
  news() {
    clearTimeout(newsTimer);
    newsTimer = window.setTimeout(
      () => void tasksPage.refresh(),
      controls ? NEWS_WAIT_MS.shown : NEWS_WAIT_MS.away,
    );
  },
};
