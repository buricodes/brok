import * as Config from '../../../config/config.ts';
import { memoryNeeded } from './catalogue.ts';
import { ask, last } from './server.ts';

const ROOMY_CONTEXT = 65_536;
const SNUG_CONTEXT = 32_768;
const COMFORTABLE_SHARE = 0.7;
const UNKNOWN_SIZE_GB = 20;
const MAKE_WITHIN = 60_000;

const made = new Set<string>();

export function contextFor(id: string) {
  const gb = last().models.find(model => model.id === id)?.gb ?? UNKNOWN_SIZE_GB;
  const isTight = memoryNeeded(gb) > Config.machine().memGB * COMFORTABLE_SHARE;
  return isTight ? SNUG_CONTEXT : ROOMY_CONTEXT;
}

const ownName = (id: string) => `brok-${id.replace(/[^\w.]+/g, '-').toLowerCase()}`;

export async function withRoom(id: string) {
  const name = ownName(id);
  if (made.has(name)) return name;
  const copy = { model: name, from: id, parameters: { num_ctx: contextFor(id) }, stream: false };
  await ask('/api/create', copy, MAKE_WITHIN);
  made.add(name);
  return name;
}
