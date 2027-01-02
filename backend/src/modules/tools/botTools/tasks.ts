import * as Tasks from '../../tasks/index.ts';
import type { TaskChange } from '../../tasks/types.ts';
import { NO_INPUT } from './schema.ts';
import type { BotTool } from '../types.ts';
import { text } from '../../../lib/toolInput.ts';

export const changeTask: BotTool = {
  name: 'task',
  description:
    'Track a piece of work on the user\'s Tasks page so they can see what you are doing. Create a task (name, short description) when you start something that takes more than a moment, spans several steps, or will run over time. Update it by id with a short note when there is progress worth seeing, and set status done when finished. For work with several steps, give steps (short plain sentences that start with a verb, like "Read the pricing pages") and then send step, the number of the step you are on, as you move along. Do not create tasks for quick answers.',
  inputSchema: {
    type: 'object',
    properties: {
      id: text('Existing task id, to update it'),
      name: text('Short task name'),
      description: text('One or two lines on what it is'),
      status: { type: 'string', enum: ['open', 'done'] },
      note: text('Short progress update the user will see'),
      steps: {
        type: 'array',
        items: { type: 'string' },
        description: 'The whole plan, 2 to 8 short plain steps',
      },
      step: { type: 'number', description: 'Number of the step you are on now, counted from 1' },
    },
  },
  run: (agentId: string, change: TaskChange) => {
    const task = Tasks.upsert(agentId, change, true);
    return `Task ${task.id} "${task.name}" is ${task.status}.`;
  },
};

export const listTasks: BotTool = {
  name: 'list_tasks',
  description: 'List your open tasks (ids, names, descriptions).',
  inputSchema: NO_INPUT,
  run: (agentId: string) => Tasks.summary(agentId),
};
