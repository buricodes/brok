import { now } from '../../lib/store.ts';
import { stepKind } from '../engine/stepKind.ts';
import { mapVersion } from './repository.ts';
import type { Pulse, ShownStep } from './types.ts';

const MOST_KEPT = 200;
const SUMMARY_LENGTH = 80;
const events: Pulse[] = [];
const steps: ShownStep[] = [];

function remember<Entry>(list: Entry[], entry: Entry) {
  list.push(entry);
  if (list.length > MOST_KEPT) list.splice(0, list.length - MOST_KEPT);
}

export function pulse(from: string | null | undefined, to: string | null | undefined) {
  if (!from || !to || from === to) return;
  remember(events, { at: now(), from, to });
}

export function step(botId: string, name: unknown, summary: unknown, command = '') {
  const tool = String(name || '');
  remember(steps, {
    at: now(),
    botId,
    name: tool,
    summary: String(summary || '').slice(0, SUMMARY_LENGTH),
    kind: stepKind(tool, command),
  });
}

export function live(since: unknown, running: string[]) {
  const from = Number(since || 0);
  return {
    now: now(),
    running,
    ver: mapVersion(),
    events: events.filter(({ at }) => at > from),
    steps: steps.filter(({ at }) => at > from),
  };
}
