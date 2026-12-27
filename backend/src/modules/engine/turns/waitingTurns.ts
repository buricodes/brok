import type { WaitingJob, WhenDone } from '../types.ts';

const waiting: WaitingJob[] = [];

export function tellAll(listeners: WhenDone[], worked: boolean, said?: string) {
  for (const listener of listeners)
    try {
      listener(worked, said);
    } catch {}
}

export const add = (job: WaitingJob) => waiting.push(job);
export const has = (agentId: string) => waiting.some(job => job.agentId === agentId);
export const chatOf = (agentId: string) => waiting.find(job => job.agentId === agentId && !job.fresh);

export function takeNext(isBusy: (agentId: string) => boolean) {
  const place = waiting.findIndex(job => !isBusy(job.agentId));
  return place < 0 ? null : waiting.splice(place, 1)[0]!;
}

function dropWhere(isMeant: (job: WaitingJob) => boolean) {
  for (let place = waiting.length - 1; place >= 0; place--) {
    if (!isMeant(waiting[place]!)) continue;
    const [job] = waiting.splice(place, 1);
    tellAll(job!.done, false);
  }
}

export const drop = (agentId: string) => dropWhere(job => job.agentId === agentId);
export const dropChat = (agentId: string, tid: string) =>
  dropWhere(job => job.agentId === agentId && job.tid === tid);
