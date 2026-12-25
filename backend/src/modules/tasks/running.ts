import { listOf } from './repository.ts';
import type { Job, Task, Workers } from './types.ts';

const jobs = new Map<string, Job>();
let workers: Workers | null = null;

export const useWorkers = (given: Workers) => {
  workers = given;
};
export const theWorkers = () => workers;
export const isBusy = (agentId: string) => !!workers?.busy(agentId);

export const jobOf = (agentId: string) => jobs.get(agentId);
export const busyBots = () => [...jobs.keys()];
export const beginJob = (agentId: string, job: Job) => jobs.set(agentId, job);
export const endJob = (agentId: string) => jobs.delete(agentId);

export function taskOf(agentId: string) {
  const id = jobs.get(agentId)?.taskId;
  return id ? listOf(agentId).find(task => task.id === id) : null;
}
export const isRunning = (agentId: string, task: Task) => jobs.get(agentId)?.taskId === task.id;

export function halt(agentId: string, task: Task, isSwap = false) {
  const job = jobs.get(agentId);
  if (job?.taskId !== task.id) return false;
  job.stopped = true;
  job.swap = isSwap;
  workers?.stop(agentId);
  return true;
}
