import { now } from '../../lib/store.ts';
import * as Transcript from '../../lib/transcript.ts';
import { condsFor, sayCond, withWords } from './conditions.ts';
import { hasBot, watches } from './repository.ts';
import { short, where } from './texts.ts';
import { DAY_MS, sayEvery } from './timing.ts';
import type { Watch } from './types.ts';

const BLOCKS_A_DAY = 48;
const [NOT_LOOKED, SAME, CHANGED, FAILED] = [-1, 0, 1, 2];
const LATEST_EVENTS = 4;

export const lookingAt = new Set<string>();
export const announce = () => Transcript.emitStateChanged('', ['watches']);

function strongest(before: number, result: number) {
  if (before === CHANGED || result === CHANGED) return CHANGED;
  return before === SAME || result === SAME ? SAME : FAILED;
}

function marks({ looks }: Watch) {
  const current = now();
  const blocks: number[] = Array(BLOCKS_A_DAY).fill(NOT_LOOKED);
  for (const [at, result] of looks) {
    const block = BLOCKS_A_DAY - 1 - Math.floor((current - at) / (DAY_MS / BLOCKS_A_DAY));
    if (block >= 0 && block < BLOCKS_A_DAY) blocks[block] = strongest(blocks[block]!, result);
  }
  return blocks;
}

function sees({ kind, part, seen }: Watch) {
  if (kind === 'email') return '';
  if (seen?.keys && !part) return `${seen.count ?? seen.keys.length} on the list`;
  return part || kind === 'app' ? short(seen?.text, 140) : 'The whole page';
}

export const watchOut = (watch: Watch) => ({
  id: watch.id,
  agentId: watch.agentId,
  name: watch.name,
  kind: watch.kind,
  url: watch.url || '',
  host: watch.host || '',
  app: watch.app || '',
  where: where(watch),
  every: watch.every,
  often: sayEvery(watch.every),
  on: watch.on,
  cond: { ...watch.cond, say: sayCond(watch.cond, watch) },
  conds: withWords(condsFor({ ...watch, text: watch.seen?.text, items: watch.seen?.keys }), watch),
  then: watch.then || '',
  sees: sees(watch),
  busy: lookingAt.has(watch.id),
  fault: watch.fault ? { kind: watch.fault.kind, text: watch.fault.text, at: watch.fault.at } : null,
  lastAt: watch.looks.at(-1)?.[0] || watch.createdAt,
  last: watch.looks.at(-1)?.[1] ?? 0,
  nextAt: watch.on ? watch.nextAt : 0,
  marks: marks(watch),
  today: watch.events.filter(({ at }) => at > new Date().setHours(0, 0, 0, 0)).length,
  events: watch.events.slice(-LATEST_EVENTS).reverse(),
  createdAt: watch.createdAt,
});

export const list = (agentId?: string) =>
  Object.values(watches())
    .filter(watch => hasBot(watch.agentId) && (!agentId || watch.agentId === agentId))
    .sort((one, other) => other.createdAt - one.createdAt)
    .map(watchOut);
