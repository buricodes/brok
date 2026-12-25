import { db } from '../../lib/store.ts';
import type { Routine } from '../routines/types.ts';
import type { OwnSubject } from './types.ts';

const SPENDING_DAYS = 30;

interface ListedTask {
  name: string;
  title?: string;
  status: unknown;
  isDone?: boolean;
  done?: boolean;
  updatedAtMs?: bigint;
  updatedAt?: number;
}
interface ListedWatch {
  agentId: string;
  name: string;
  url?: string;
  sees?: string;
  on: boolean;
  fault?: { text: string } | null;
  events: { at: number; line: string }[];
}
type Sees = (agentId: string) => boolean;

const nameOf = (agentId: string) => db.agents[agentId]?.name;

async function readTasks(sees: Sees) {
  const Tasks = await import('../tasks/index.ts');
  const tasksOf = (agentId: string) => Tasks.wireList(agentId, true).tasks as ListedTask[];
  return Object.values(db.agents)
    .map(agent => agent.id)
    .filter(sees)
    .flatMap(agentId =>
      tasksOf(agentId).map(task => ({
        bot: nameOf(agentId),
        title: task.title || task.name,
        status: task.status,
        done: !!(task.isDone ?? task.done),
        at: Number(task.updatedAtMs || task.updatedAt || 0),
      })),
    );
}

function lastRunOf(routine: Routine) {
  const run = routine.runs?.at(-1);
  return run ? { at: run.finishedAt || run.startedAt, status: run.status } : null;
}

async function readRoutines(sees: Sees) {
  const Routines = await import('../routines/index.ts');
  const nextRun = Routines.nextRun as (schedule: string) => number | undefined;
  return Object.values(db.routines || {})
    .filter(routine => sees(routine.agentId))
    .map(routine => ({
      bot: nameOf(routine.agentId),
      name: routine.name,
      when: routine.triggerDescription || Routines.describe(routine.schedule),
      on: !!routine.isEnabled,
      next: nextRun(routine.schedule) || 0,
      lastRun: lastRunOf(routine),
    }));
}

async function readWatches(sees: Sees) {
  const Watches = await import('../watches/index.ts');
  const listWatches = Watches.list as (agentId?: string) => ListedWatch[];
  return listWatches()
    .filter(watch => sees(watch.agentId))
    .map(watch => ({
      bot: nameOf(watch.agentId),
      name: watch.name,
      link: watch.url,
      sees: watch.sees,
      on: watch.on,
      problem: watch.fault?.text || '',
      changes: watch.events.map(event => ({ at: event.at, text: event.line })),
    }));
}

export async function readOwnSubject(subject: OwnSubject, agentId: string): Promise<unknown> {
  const isMain = agentId === db.settings.mainAgentId;
  const sees: Sees = id => !!db.agents[id] && (isMain || id === agentId);
  if (subject === 'spending' && !isMain) throw new Error('Only the main Bot can show spending.');
  if (subject === 'tasks') return readTasks(sees);
  if (subject === 'routines') return readRoutines(sees);
  if (subject === 'watching') return readWatches(sees);
  return (await import('../usage/index.ts')).summary(SPENDING_DAYS);
}
