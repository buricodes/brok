import { db } from '../../lib/store.ts';
import * as Subagents from '../../modules/engine/subagents.ts';
import * as Tasks from '../../modules/tasks/index.ts';
import { onCall } from './service.ts';
import type { ForBot } from './service.ts';

const FRESH_MS = 120_000;

interface OneTask extends ForBot {
  taskId: string;
}

onCall('ListAgentTasks', ({ agentId, includeRecentlyDone }: ForBot & { includeRecentlyDone?: boolean }) =>
  Tasks.wireList(agentId, includeRecentlyDone !== false),
);
onCall('MarkAgentTaskDone', ({ agentId, taskId }: OneTask) => ({ tasks: Tasks.markDone(agentId, taskId) }));
onCall('MarkAgentTaskRead', ({ agentId, taskId }: OneTask) => ({ tasks: Tasks.markRead(agentId, taskId) }));
onCall('SetAgentTaskPinned', ({ agentId, taskId, pinned }: OneTask & { pinned?: boolean }) => ({
  tasks: Tasks.setPinned(agentId, taskId, !!pinned),
}));

onCall('ListSubagents', ({ agentId }: ForBot) => ({
  subagents: Subagents.forParent(agentId).map(helper => ({
    subagentId: helper.childId,
    subagentType: db.agents[helper.childId]?.name ?? 'Bot',
    title: helper.title,
    startedAtMs: BigInt(helper.startedAt),
    freshUntilMs: BigInt(Date.now() + FRESH_MS),
  })),
}));
