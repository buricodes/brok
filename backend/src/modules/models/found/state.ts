import { memoryNeeded } from '../ollama/catalogue.ts';
import { isAwake } from './awake.ts';
import { onDisk } from './disk.ts';
import { roomFor } from './launch.ts';
import { programFor, runnable } from './programs.ts';
import { inServers } from './servers.ts';
import { ON_DISK, type InServer, type OnDisk } from './types.ts';

const LM_STUDIO = /[/\\]\.?lm-?studio[/\\]/;
const ROOM_IN_A_SERVER = 32_768;

const showServed = ({ id, port, server }: InServer) => ({
  id,
  source: port,
  gb: 0,
  need: 0,
  note: `Already running in ${server}`,
  ready: true,
  tools: true,
  wants: '',
});

function showOnDisk(model: OnDisk) {
  const program = programFor(model);
  const isReady = !!runnable(model);
  return {
    id: model.id,
    source: ON_DISK,
    gb: model.gb,
    need: memoryNeeded(model.gb),
    note: isAwake(model.id) ? 'Awake now' : isReady ? `Runs with ${program!.name}` : 'On this computer',
    ready: isReady,
    tools: model.tools,
    wants: isReady ? '' : (program?.name ?? 'its own program'),
  };
}

export async function state(isFresh = false) {
  const served = await inServers(isFresh);
  const isInLmStudio = served.some(({ server }) => server === 'LM Studio');
  const ids = new Set(served.map(({ id }) => id));
  const waiting = onDisk(isFresh).filter(
    ({ id, folder }) => !ids.has(id) && !(isInLmStudio && LM_STUDIO.test(folder)),
  );
  return [...served.map(showServed), ...waiting.map(showOnDisk)];
}

export const usableOnDisk = () =>
  onDisk(true)
    .filter(model => model.tools && runnable(model))
    .map(({ id }) => id);

export async function isUsable(id: string, source: string) {
  if (source === ON_DISK) return usableOnDisk().includes(id);
  return (await inServers(true)).some(model => model.id === id && model.port === source);
}

export const isOnDisk = (id: string) => onDisk().some(model => model.id === id);

export function roomOf(id: string, source: string) {
  if (source !== ON_DISK) return ROOM_IN_A_SERVER;
  const model = onDisk().find(each => each.id === id);
  return model ? roomFor(model) : ROOM_IN_A_SERVER;
}
