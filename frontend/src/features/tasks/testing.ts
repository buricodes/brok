import type { Task } from '@shared/tasks.ts';
import type { Team } from './team.ts';

export const TEAM: Team = {
  bots: [
    { id: 'brok', name: 'Brok', color: 'pink', shape: 'pebble' },
    { id: 'nova', name: 'Nova', color: 'cyan', shape: 'star' },
    { id: 'moss', name: 'Moss', color: 'green', shape: 'cloud', paused: true },
  ],
  mainBot: 'brok',
  working: [],
  ideas: [{ text: 'Tidy my notes', botId: 'nova', note: 'Nova reads them all' }],
};

export const madeUpTask = (more: Partial<Task>): Task => ({
  id: 't1',
  agentId: 'nova',
  name: 'Water the plants',
  brief: '',
  state: 'work',
  ask: '',
  askKind: '',
  opts: [],
  plan: [],
  trail: [],
  log: [],
  files: [],
  step: { verb: 'Reading', rest: 'the list', kind: 'files' },
  startedAt: Date.now(),
  result: '',
  from: '',
  after: '',
  ...more,
});
