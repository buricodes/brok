import * as Config from '../../config/config.ts';
import * as Platform from '../../lib/platform.ts';
import * as Deepgram from './deepgram.ts';
import * as Listening from './listening.ts';
import { mascotPost } from '../../lib/notchLink.ts';
import type { AudioChoices, Device } from './types.ts';

const LONGEST_NAME = 200;
const ANSWER_MS = 3000;
const DEFAULTS: AudioChoices = { mic: null, speaker: null, follow: true, quiet: true };
const readChoices = (): AudioChoices => ({ ...DEFAULTS, ...Config.get().audio });
const state = () => ({
  ...readChoices(),
  writes: Listening.available(),
  talks: Deepgram.enabled(),
  mac: Platform.MAC,
});

const nameOf = (name: unknown) => String(name || '').slice(0, LONGEST_NAME);
const choice = (device: Partial<Device> | null | undefined): Device | null =>
  device?.name ? { name: nameOf(device.name), usual: nameOf(device.usual) } : null;

type Patch = Partial<AudioChoices>;
function change(patch: Patch) {
  const next = readChoices();
  for (const side of ['mic', 'speaker'] as const) if (side in patch) next[side] = choice(patch[side]);
  for (const flag of ['follow', 'quiet'] as const)
    if (typeof patch[flag] === 'boolean') next[flag] = patch[flag];
  Config.set({ audio: next });
  return state();
}

async function askMac(body: object): Promise<{ devices?: unknown[]; ok?: boolean }> {
  if (!Platform.MAC) return {};
  try {
    return await (await mascotPost('/sound', body, { timeoutMs: ANSWER_MS })).json();
  } catch {
    return {};
  }
}

interface LevelRequest {
  side?: string;
  name?: unknown;
  level?: unknown;
}

async function setLevel({ side, name, level }: LevelRequest) {
  const answer = await askMac({
    side: side === 'mic' ? 'mic' : 'speaker',
    name: nameOf(name),
    level: Number(level) || 0,
  });
  return { ok: !!answer.ok };
}

export const OPS = {
  audio: () => state(),
  'audio-set': (patch: Patch) => change(patch),
  'audio-devices': async () => ({ devices: (await askMac({})).devices || [] }),
  'audio-level': (request: LevelRequest) => setLevel(request),
  'audio-service': async () => ({ service: await Deepgram.reach() }),
};
