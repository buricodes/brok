import * as Config from '../../config/config.ts';
import { now } from '../../lib/store.ts';
import { askStatus, askUsage } from './askClaude.ts';
import type { AuthStatus, PlanLimit } from './types.ts';

interface Kept<Answer> {
  at: number;
  answer: Answer;
}

const STATUS_LASTS_MS = 60_000;
const USAGE_LASTS_MS = 120_000;
const statuses = new Map<string, Kept<AuthStatus>>();
const usages = new Map<string, Kept<PlanLimit[]>>();
const asking = new Map<string, Promise<unknown>>();

function askOnce<Answer>(question: string, ask: () => Promise<Answer>) {
  if (!asking.has(question))
    asking.set(
      question,
      ask().finally(() => asking.delete(question)),
    );
  return asking.get(question) as Promise<Answer>;
}

async function freshStatus(id: string): Promise<AuthStatus> {
  const program = Config.claudeBin();
  if (!program) return { loggedIn: false };
  const answer = await askStatus(program, id);
  statuses.set(id, { at: now(), answer });
  return answer;
}
async function freshUsage(id: string): Promise<PlanLimit[] | null> {
  const program = Config.claudeBin();
  if (!program) return null;
  const answer = await askUsage(program, id);
  usages.set(id, { at: now(), answer });
  return answer;
}

export function statusOf(id: string): Promise<AuthStatus> {
  const kept = statuses.get(id);
  if (kept && now() - kept.at < STATUS_LASTS_MS) return Promise.resolve(kept.answer);
  return askOnce(`status:${id}`, () => freshStatus(id));
}
export function usageOf(id: string): Promise<PlanLimit[] | null> {
  const kept = usages.get(id);
  if (kept && now() - kept.at < USAGE_LASTS_MS) return Promise.resolve(kept.answer);
  return askOnce(`usage:${id}`, () => freshUsage(id));
}

export const recheck = () => statuses.clear();
export const forgetStatus = (id: string) => statuses.delete(id);
export const lastStatus = (id: string) => statuses.get(id)?.answer;
export const lastUsage = (id: string) => usages.get(id)?.answer;

export function refreshInBackground(id: string) {
  const status = statuses.get(id);
  const usage = usages.get(id);
  if (!status || now() - status.at > STATUS_LASTS_MS)
    statusOf(id)
      .then((known): unknown => known.loggedIn && usageOf(id))
      .catch(() => {});
  else if (status.answer.loggedIn && (!usage || now() - usage.at > USAGE_LASTS_MS))
    usageOf(id).catch(() => {});
}
