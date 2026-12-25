import { now } from '../../lib/store.ts';
import { Attention } from '../approvals/index.ts';
import * as Inbox from '../inbox/index.ts';
import { botName } from './repository.ts';
import { short } from './texts.ts';
import { HOUR_MS, MINUTE_MS } from './timing.ts';
import type { Watch } from './types.ts';

interface Trouble {
  kind?: string;
  message: string;
}

const OFFLINE_FAILS_AFTER_MS = 6 * HOUR_MS;
const FAILS_BEFORE_TELLING = 3;
const SOON = 5;
const SLOWEST_RETRY = 360;
const MOST_DOUBLINGS = 6;
const LOOKED_AT_TWICE = new Set(['signin', 'gone', 'lost', 'blocked', 'number']);

const soon = ({ every }: Watch) => now() + Math.min(every, SOON) * MINUTE_MS;

function isJustOffline(watch: Watch, kind: string) {
  if (kind !== 'offline' && kind !== 'app') return false;
  watch.offSince ??= now();
  return now() - watch.offSince < OFFLINE_FAILS_AFTER_MS;
}

function retryMinutes(every: number, fails: number) {
  const slower = Math.max(every, SOON) * 2 ** Math.min(fails - 1, MOST_DOUBLINGS);
  return Math.min(slower, Math.max(every, SLOWEST_RETRY));
}

function tellTrouble({ id, agentId, name }: Watch, text: string) {
  const title = `Cannot see “${short(name, 50)}”`;
  Inbox.add({
    botId: agentId,
    section: 'heads',
    level: 'attention',
    title,
    message: `${text} Open Routines to sort it out.`,
    key: `watch-fault:${id}`,
  });
  if (!Inbox.audible(agentId, { level: 'attention' })) return;
  Attention.pushAlert({
    botId: agentId,
    botName: botName(agentId),
    title,
    message: text,
    kind: 'info',
    level: 'attention',
    page: 'routines',
    item: id,
  });
}

export function noteTrouble(watch: Watch, error: Trouble) {
  const kind = error.kind || 'fail';
  if (isJustOffline(watch, kind)) {
    watch.nextAt = soon(watch);
    return;
  }
  const fails = (watch.fails || 0) + 1;
  watch.fails = fails;
  watch.looks.push([now(), 2]);
  watch.nextAt = now() + retryMinutes(watch.every, fails) * MINUTE_MS;
  const isKnownKind = LOOKED_AT_TWICE.has(kind);
  if (isKnownKind && kind !== 'signin' && fails < 2) {
    watch.nextAt = soon(watch);
    return;
  }
  if (!isKnownKind && fails < FAILS_BEFORE_TELLING) return;
  const text = error.kind ? error.message : 'It could not be looked at.';
  const isNews = watch.fault?.kind !== kind;
  watch.fault = { kind, text, at: watch.fault?.at || now() };
  if (isNews) tellTrouble(watch, text);
}
