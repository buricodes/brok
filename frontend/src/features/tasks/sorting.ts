import type { Board, Task, TaskState } from '@shared/tasks.ts';
import { botOf, type Team } from './team.ts';
import { countInWords, dayOf } from './words.ts';

const MOST_FINISHED = 150;

export const EMPTY_BOARD: Board = { tasks: [], soon: [], needs: 0 };

const inState = ({ tasks }: Board, state: TaskState) =>
  tasks.filter(task => task.state === state).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

export function groupsOf(board: Board) {
  const waiting = (['next', 'held', 'open'] as const).flatMap(state => inState(board, state));
  return { asking: inState(board, 'need'), working: inState(board, 'work'), waiting };
}
export type Groups = ReturnType<typeof groupsOf>;

export function summaryOf({ asking, working, waiting }: Groups) {
  const parts = [];
  if (asking.length)
    parts.push(`${countInWords(asking.length)} ${asking.length === 1 ? 'needs' : 'need'} you`);
  if (working.length) parts.push(`${countInWords(working.length)} being worked on`);
  if (!parts.length && waiting.length) parts.push(`${countInWords(waiting.length)} waiting`);
  return parts.length ? `${parts.join('. ')}.` : 'Nothing on right now.';
}

export const countFinished = ({ tasks }: Board) => tasks.filter(task => task.state === 'done').length;

export function finishedByDay({ tasks }: Board) {
  const days = new Map<string, Task[]>();
  const finished = tasks
    .filter(task => task.state === 'done')
    .sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0))
    .slice(0, MOST_FINISHED);
  for (const task of finished) {
    const day = dayOf(task.doneAt ?? 0);
    days.set(day, [...(days.get(day) ?? []), task]);
  }
  return [...days];
}

export function hintFor(team: Team, botId: string, board: Board) {
  if (botId === team.mainBot) return 'Brok gives it to whoever fits best.';
  const { name, paused } = botOf(team, botId);
  if (paused) return `${name} is paused, so this waits until you resume them.`;
  const isBusy = team.working.includes(botId) || inState(board, 'next').some(task => task.agentId === botId);
  return isBusy ? `${name} is busy, so this waits its turn.` : `${name} is free and starts right away.`;
}
