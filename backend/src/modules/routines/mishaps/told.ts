import type { Mishap } from '../types.ts';
import { shortLine } from './words.ts';

export interface Back {
  app?: string;
  mail?: string;
}

const LONGEST_PROBLEM = 240;
const LONGEST_SITE = 60;
export const KINDS = ['blocked', 'signin', 'missing', 'error'];

const told = new Map<string, Mishap>();
const listeners: ((back: Back) => void)[] = [];

function webAddress(given?: string) {
  try {
    const address = new URL(String(given || ''));
    return /^https?:$/.test(address.protocol) ? address.href : '';
  } catch {
    return '';
  }
}

export function tell(agentId: string, given: Partial<Mishap>) {
  if (told.get(agentId)?.app && !given.app) return;
  told.set(agentId, {
    kind: KINDS.includes(given.kind!) ? given.kind! : 'error',
    what: shortLine(given.what, LONGEST_PROBLEM),
    site: shortLine(given.site, LONGEST_SITE),
    url: webAddress(given.url),
    app: given.app || '',
    mail: given.mail || '',
  });
}

export const forget = (agentId: string) => void told.delete(agentId);
export function take(agentId: string) {
  const mishap = told.get(agentId);
  told.delete(agentId);
  return mishap || null;
}

export const onBack = (listener: (back: Back) => void) => listeners.push(listener);
export function isBack(back: Back) {
  for (const listener of listeners) listener(back);
}
