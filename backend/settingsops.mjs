import { db, save } from './store.mjs';
import * as Config from './config.mjs';
import './usage.mjs';
import * as Models from './models.mjs';
import * as Keys from './keys.mjs';
import * as Ollama from './ollama.mjs';
import * as Prefs from './prefs.mjs';
import * as UsageWeek from './usageweek.mjs';

const paid = days => {
  const from = Date.now() - days * 86400_000;
  const sum = {};
  for (const r of db.usage ?? [])
    if (r.at >= from) {
      const k =
        r.via === 'local'
          ? 'local'
          : r.account === 'api' || r.via === 'key'
            ? `key:${r.provider || 'anthropic'}`
            : 'plan';
      (sum[k] ??= { usd: 0, bots: {} }).usd += r.costUsd;
      sum[k].bots[r.agentId] = 1;
    }
  return Object.entries(sum).map(([id, s]) => ({ id, usd: +s.usd.toFixed(2), bots: Object.keys(s.bots) }));
};

export const OPS = {
  models: () => Models.state(),
  'model-choose': async x => ({ brain: await Models.choose(x.agentId, x.brain) }),
  'model-default': x => {
    if (!Models.NAMES[x.model]) throw new Error('Unknown model');
    Config.set({ botModel: x.model });
    return { ok: true };
  },
  'model-routines': x => ({ routines: Models.setRoutines(x.brain) }),
  'plan-out': x => Models.setPlanOut(x),
  'server-connect': x => Models.connectServer(x.url, x.key),
  'agent-mode': x => {
    if (!['claude', 'api'].includes(x.mode)) throw new Error('Unknown setting');
    if (x.mode === 'api' && !Config.apiReady()) throw new Error('Add a key for thinking first.');
    Config.set({ agentMode: x.mode });
    return { ok: true };
  },
  'ollama-get': x => Ollama.download(x.id),
  'ollama-stop': () => {
    Ollama.stopDownload();
    return { ok: true };
  },
  keys: () => ({ keys: Keys.state() }),
  'key-add': x => Keys.add(x.key, x.service),
  'key-remove': x => Keys.remove(x.id),
  'key-models': async x => ({ models: await Keys.models(x.id) }),
  prefs: x => (Object.keys(x).length ? Prefs.set(x) : Prefs.read()),
  'usage-week': () => UsageWeek.week(),
  'usage-paid': () => ({ paid: paid(30), spike: !Config.get().spikeOff }),
  spike: x => {
    Config.set({ spikeOff: !x.on });
    save();
    return { ok: true };
  },
};
