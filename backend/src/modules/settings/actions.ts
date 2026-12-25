import * as Config from '../../config/config.ts';
import * as Preferences from '../../config/preferences.ts';
import { save } from '../../lib/store.ts';
import * as Usage from '../usage/index.ts';
import * as Models from '../models/index.ts';
import { Keys } from '../accounts/index.ts';
import type { ModelWish } from '../models/types.ts';
import { paidInLast } from './paid.ts';
import type { Preferences as PreferencesAsked } from './types.ts';

const PAID_DAYS = 30;

function setDefaultModel({ model }: { model: string }) {
  if (!Models.NAMES[model]) throw new Error('Unknown model');
  Config.set({ botModel: model });
  return { ok: true };
}

function setAgentMode({ mode }: { mode: string }) {
  if (!['claude', 'api'].includes(mode)) throw new Error('Unknown setting');
  if (mode === 'api' && !Config.apiReady()) throw new Error('Add a key for thinking first.');
  Config.set({ agentMode: mode });
  return { ok: true };
}

function stopDownload() {
  Models.Ollama.stopDownload();
  return { ok: true };
}

function setSpikeWarning({ on: isWanted }: { on?: boolean }) {
  Config.set({ spikeOff: !isWanted });
  save();
  return { ok: true };
}

export const OPS = {
  models: () => Models.state(),
  'model-choose': async ({ agentId, brain }: { agentId: string; brain: ModelWish }) => ({
    brain: await Models.choose(agentId, brain),
  }),
  'model-default': setDefaultModel,
  'model-routines': ({ brain }: { brain: ModelWish | null }) => ({ routines: Models.setRoutines(brain) }),
  'plan-out': (plan: { how: string; model?: string }) => Models.setPlanOut(plan),
  'server-connect': ({ url, key }: { url?: string; key?: string }) => Models.connectServer(url, key),
  'agent-mode': setAgentMode,
  'ollama-get': ({ id }: { id: string }) => Models.Ollama.download(id),
  'ollama-stop': stopDownload,
  keys: () => ({ keys: Keys.state() }),
  'key-add': ({ key, service }: { key?: string; service?: string }) => Keys.add(key, service),
  'key-remove': ({ id }: { id: string }) => Keys.remove(id),
  'key-models': async ({ id }: { id: string }) => ({ models: await Keys.models(id) }),
  prefs: (asked: PreferencesAsked) =>
    Object.keys(asked).length ? Preferences.set(asked) : Preferences.read(),
  'usage-week': () => Usage.week(),
  'usage-paid': () => ({ paid: paidInLast(PAID_DAYS), spike: !Config.get().spikeOff }),
  spike: setSpikeWarning,
};
