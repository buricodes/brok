import { db, now } from '../../../lib/store.ts';
import { HandOff as Handoff } from '../../../modules/approvals/index.ts';
import * as Routines from '../../../modules/routines/index.ts';
import * as Tasks from '../../../modules/tasks/index.ts';
import type { Agent } from '../../../types/data.ts';
import { callService } from '../../calls/service.ts';
import type { ForBot } from '../../calls/service.ts';

const WEEK_MS = 7 * 864e5;
const NEXT_ROUTINES = 5;
const LONGEST_NAME = 90;

function add({ agentId, text: written }: ForBot & { text?: unknown }) {
  const text = String(written || '').trim();
  if (!text || !db.agents[agentId]) throw new Error('Nothing to add');
  const name = text
    .split('\n')[0]!
    .replace(/[*_#>`]/g, '')
    .trim();
  const task = Tasks.upsert(agentId, {
    name: name.length > LONGEST_NAME ? name.slice(0, LONGEST_NAME - 1).trimEnd() + '…' : name,
    description: text === name ? '' : text,
  });
  return { task: task.id };
}

const routinesOf = (bot: Agent) =>
  Routines.forAgent(bot.id).map(routine => ({
    ...Routines.routineWire(routine),
    agentId: bot.id,
    enabled: routine.isEnabled,
    schedule: routine.schedule,
    lastRun: routine.runs?.at(-1) || null,
    look: Routines.look(routine),
  }));
function overview() {
  const bots = Object.values(db.agents).filter(bot => bot.kind !== 2);
  return {
    tasks: bots.flatMap(bot =>
      Tasks.wireList(bot.id, true).tasks.map(task => ({ ...task, agentId: bot.id })),
    ),
    routines: bots.flatMap(routinesOf),
  };
}

function board() {
  const routines = Object.values(db.routines || {});
  const inAWeek = now() + WEEK_MS;
  const soon = routines
    .filter(routine => routine.isEnabled && db.agents[routine.agentId])
    .map(routine => ({
      id: routine.id,
      name: routine.name,
      agentId: routine.agentId,
      at: Routines.nextRun(routine.schedule) || 0,
      morning: routine.schedule === Routines.MORNING,
    }))
    .filter(routine => routine.morning || (routine.at && routine.at < inAWeek))
    .sort((a, b) => (a.at || inAWeek) - (b.at || inAWeek))
    .slice(0, NEXT_ROUTINES);
  return { ...Tasks.board({ routines, takeover: id => Handoff.current(id) }), soon };
}

export const TASKS = {
  tasks: ({ agentId }: ForBot) => callService('ListAgentTasks', { agentId, includeRecentlyDone: true }),
  board,
  overview,
  'task-add': add,
  'task-hand': (x: { agentId?: unknown; text?: unknown }) => Tasks.hand(String(x.agentId || ''), x.text),
  'task-move': (x: Parameters<typeof Tasks.move>[1] & { do?: unknown }) => Tasks.move(String(x.do || ''), x),
  'task-done': ({ agentId, taskId }: ForBot & { taskId: string }) =>
    callService('MarkAgentTaskDone', { agentId, taskId }),
  routines: ({ agentId }: ForBot) => callService('ListAgentRoutines', { agentId }),
  'routine-toggle': ({ id, on }: { id: string; on?: unknown }) =>
    callService('SetAgentRoutineEnabled', { automationId: id, isEnabled: !!on }),
  'routine-run': ({ id }: { id: string }) => callService('RunAgentAutomationNow', { automationId: id }),
};
