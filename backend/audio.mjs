import * as Config from './config.mjs';
import * as Platform from './platform.mjs';
import * as Deepgram from './deepgram.mjs';
import * as SpeechToText from './stt.mjs';
import { mascotPost } from './mascotlink.mjs';

const NAME_MAX = 200;
const START = { mic: null, speaker: null, follow: true, quiet: true };
const read = () => ({ ...START, ...Config.get().audio });
const state = () => ({
  ...read(),
  writes: SpeechToText.available(),
  talks: Deepgram.enabled(),
  mac: Platform.MAC,
});

const nameOf = v => String(v || '').slice(0, NAME_MAX);
const choice = v => (v?.name ? { name: nameOf(v.name), usual: nameOf(v.usual) } : null);

function set(patch) {
  const next = read();
  for (const side of ['mic', 'speaker']) if (side in patch) next[side] = choice(patch[side]);
  for (const flag of ['follow', 'quiet']) if (typeof patch[flag] === 'boolean') next[flag] = patch[flag];
  Config.set({ audio: next });
  return state();
}

async function ask(body) {
  if (!Platform.MAC) return {};
  try {
    return await (await mascotPost('/sound', body, { timeoutMs: 3000 })).json();
  } catch {
    return {};
  }
}

export const OPS = {
  audio: () => state(),
  'audio-set': x => set(x),
  'audio-devices': async () => ({ devices: (await ask({})).devices || [] }),
  'audio-level': async x => ({
    ok: !!(
      await ask({
        side: x.side === 'mic' ? 'mic' : 'speaker',
        name: nameOf(x.name),
        level: Number(x.level) || 0,
      })
    ).ok,
  }),
  'audio-service': async () => ({ service: await Deepgram.reach() }),
};
