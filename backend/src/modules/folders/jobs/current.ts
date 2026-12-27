import { now } from '../../../lib/store.ts';
import type { BotJob } from '../types.ts';

const jobs = new Map<string, BotJob>();

const newJob = (): BotJob => ({ at: now(), title: '', folders: new Map(), asked: new Map() });

export function startJob(agentId: string) {
  if (!jobs.get(agentId)?.isOpen) jobs.set(agentId, { ...newJob(), isOpen: true });
}
export function jobOf(agentId: string) {
  if (!jobs.has(agentId)) jobs.set(agentId, newJob());
  return jobs.get(agentId)!;
}
export function endJob(agentId: string) {
  const job = jobs.get(agentId);
  jobs.delete(agentId);
  return job;
}
export const workersIn = (folderId: string) =>
  [...jobs].filter(([, { folders }]) => folders.has(folderId)).map(([agentId]) => agentId);
