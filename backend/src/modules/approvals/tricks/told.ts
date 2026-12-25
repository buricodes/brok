import { now } from '../../../lib/store.ts';

type Tell = (agentId: string, text: string) => unknown;

const REMEMBERED = 500;
const told = new Map<string, number>();
let tell: Tell = () => false;

export const wire = (toBot: Tell) => {
  tell = toBot;
};
export const tellBot = (agentId: string, text: string) => tell(agentId, `[Brok system] ${text}`);

export function wasJustTold(key: string, withinMs: number) {
  const last = told.get(key) || 0;
  if (now() - last < withinMs) return true;
  told.set(key, now());
  if (told.size > REMEMBERED) told.delete(told.keys().next().value!);
  return false;
}

const warningKey = (agentId: string, source: string) => `row|${agentId}|${source}`;
export const wasWarnedAbout = (agentId: string, source: string, withinMs: number) =>
  wasJustTold(warningKey(agentId, source), withinMs);
export const forgetWarning = (agentId: string, source: string) => told.delete(warningKey(agentId, source));
