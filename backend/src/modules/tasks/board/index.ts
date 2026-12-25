import { now } from '../../../lib/store.ts';
import { Attention } from '../../approvals/index.ts';
import type { Routine } from '../../routines/types.ts';
import { allTasks, botOf } from '../repository.ts';
import { busyBots, isBusy, isRunning, jobOf } from '../running.ts';
import { promote } from '../turns.ts';
import { isForUser, needOf } from './needs.ts';
import { isAsking, questionRow, routineRow, taskRow } from './rows.ts';
import type { BoardTask, Pending, Takeover } from '../types.ts';

interface BoardAsked {
  routines?: Routine[];
  takeover?: (agentId: string) => Takeover | null | undefined;
}

export function board({ routines = [], takeover = () => null }: BoardAsked = {}) {
  const pending: Pending[] = Attention.listPending();
  const shown = new Set<string>();
  const rows: BoardTask[] = [];
  const need = (agentId: string) => needOf(agentId, pending, takeover(agentId));

  for (const agentId of busyBots()) if (need(agentId)) promote(agentId);

  for (const { agentId, task } of allTasks()) {
    if (!botOf(agentId)) continue;
    const asked = isRunning(agentId, task) ? need(agentId) : null;
    if (isAsking(task, asked)) shown.add(agentId);
    rows.push(taskRow(agentId, task, asked));
  }

  for (const routine of routines) {
    const { agentId } = routine;
    const run = routine.runs?.find(({ status }) => status === 'running');
    if (!run || !botOf(agentId) || !isBusy(agentId) || jobOf(agentId)) continue;
    const asked = need(agentId);
    if (asked) shown.add(agentId);
    rows.push(routineRow(routine, run.startedAt, asked));
  }

  for (const one of pending) {
    if (!isForUser(one) || !botOf(one.botId) || shown.has(one.botId)) continue;
    shown.add(one.botId);
    rows.push(questionRow(one, needOf(one.botId, pending)!));
  }
  return { now: now(), tasks: rows, needs: rows.filter(({ state }) => state === 'need').length };
}
