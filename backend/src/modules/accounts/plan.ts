import { currentId, DEFAULT, planIds } from './folders.ts';
import { isOut, keyAccounts, labelOf } from './repository.ts';
import { lastStatus, lastUsage, refreshInBackground, statusOf, usageOf } from './status.ts';
import type { AuthStatus, KeyAccount, PlanLimit } from './types.ts';

const FULL = 100;
const keyInUse = () => keyAccounts().find(({ id }) => id === currentId());

export async function usage() {
  const answers = planIds().map(async (id): Promise<[string, PlanLimit[] | null]> => {
    const { loggedIn } = await statusOf(id);
    return [id, loggedIn ? await usageOf(id) : null];
  });
  return Object.fromEntries(await Promise.all(answers));
}

export async function planOf(id: string) {
  const { loggedIn } = await statusOf(id);
  const limits = loggedIn ? (await usageOf(id)) || [] : [];
  return { signedIn: !!loggedIn, limits, out: isOut(id) };
}
export async function plan() {
  if (keyInUse()) return { kind: 'key', limits: [] };
  return { kind: 'plan', ...(await planOf(currentId())) };
}

function ownName(id: string, key?: KeyAccount, status?: AuthStatus) {
  if (key) return key.label || `API key ending ${key.last4}`;
  return status?.email || (id === DEFAULT ? 'This computer' : 'Claude account');
}
export function menuStatus() {
  const id = currentId();
  const key = keyInUse();
  const status = lastStatus(id);
  const limits = lastUsage(id) || [];
  if (!key) refreshInBackground(id);
  const percent = key ? 0 : Math.max(0, ...limits.map(limit => limit.percent));
  return {
    name: labelOf(id) || ownName(id, key, status),
    percent: Math.min(FULL, percent),
    out: isOut(id),
  };
}
