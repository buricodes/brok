import { now } from '../../../lib/store.ts';
import * as Brain from '../../memory/index.ts';
import { showWork } from './card.ts';
import type { Job } from './types.ts';

const LONGEST_DOING = 60;

export function endAct(job: Job) {
  const last = job.acts.at(-1);
  if (last && last.ms === undefined) last.ms = now() - last.at;
}

export function beginAct(job: Job, doing: unknown) {
  job.doing = String(doing || job.doing).slice(0, LONGEST_DOING);
  job.steps.push(job.doing);
  endAct(job);
  job.acts.push({ words: job.doing, at: now() });
  showWork(job);
  Brain.step(job.agentId, 'useMac', job.doing);
}
