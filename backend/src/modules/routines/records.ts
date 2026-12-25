import { isSpecial, nextRun, WEBHOOK } from './schedule.ts';
import type { Routine } from './types.ts';
import { hookUrl } from './webLink.ts';

const RUNS_SENT = 20;
const EVERY_ACTION = { allowedActions: [1, 2, 3, 4] };

export const record = (routine: Routine) => ({
  id: routine.id,
  name: routine.name,
  prompt: routine.prompt,
  ...(routine.schedule === WEBHOOK ? { webhookUrl: hookUrl(routine) } : {}),
  trigger: isSpecial(routine.schedule) ? { type: 'manual' } : { type: 'cron', schedule: routine.schedule },
  schedule: routine.schedule,
  ...(routine.when ? { only_when: routine.when } : {}),
  ...(routine.hold ? { lastProblem: routine.hold.what } : {}),
  triggerDescription: routine.triggerDescription,
  isEnabled: routine.isEnabled,
  createdAt: routine.createdAt,
  filePath: '',
  runs: routine.runs.slice(-RUNS_SENT),
  ...(routine.isEnabled ? { nextRunAt: nextRun(routine.schedule) } : {}),
  agentId: routine.agentId,
});

export const wire = (routine: Routine) => ({
  automationId: routine.id,
  recordJson: JSON.stringify(record(routine)),
  viewerPermissions: EVERY_ACTION,
});

export const routineWire = (routine: Routine) => ({
  automationId: routine.id,
  routineId: routine.id,
  name: routine.name,
  triggerDescription: routine.triggerDescription,
  schedule: routine.schedule,
  isEnabled: routine.isEnabled,
  nextRunAtMs: BigInt(routine.isEnabled ? (nextRun(routine.schedule) ?? 0) : 0),
  createdAtMs: BigInt(routine.createdAt),
  runAsIsViewer: true,
  recordJson: JSON.stringify(record(routine)),
  viewerPermissions: EVERY_ACTION,
});
