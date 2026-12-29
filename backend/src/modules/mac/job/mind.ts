import * as Config from '../../../config/config.ts';
import * as Platform from '../../../lib/platform.ts';
import { now } from '../../../lib/store.ts';
import { Accounts, Keys } from '../../accounts/index.ts';
import { CLAUDE, familyOf } from '../../models/index.ts';
import type { Mind } from './types.ts';

const PLAN_RESTS_MS = 10 * 60_000;

let planRestsUntil = 0;
export const restPlan = () => {
  planRestsUntil = now() + PLAN_RESTS_MS;
};

export function mindOnKey(): Mind | null {
  const settings = Config.get();
  if (Config.apiReady() && settings.apiProvider !== 'ollama') return settings;
  const apiKey = Keys.read('anthropic');
  if (!apiKey) return null;
  return { ...settings, apiProvider: 'anthropic', apiModel: CLAUDE.haiku, macModel: '', apiKey };
}

function hasPlan() {
  const program = Config.claudeBin();
  return Config.mode() === 'claude' && !!program && Platform.isFile(program);
}

function mindOnPlan(): Mind | null {
  const settings = Config.get();
  const chosen = settings.macModel || '';
  const isOtherModel = !!chosen && !familyOf(chosen);
  if (!hasPlan() || isOtherModel || now() < planRestsUntil || Accounts.isOut(Accounts.planAccount()))
    return null;
  return {
    ...settings,
    apiProvider: 'anthropic',
    apiModel: CLAUDE.sonnet,
    macModel: chosen,
    apiKey: '',
    isOnPlan: true,
  };
}

export const chooseMind = () => mindOnPlan() || mindOnKey();
export const modelOf = (mind: Mind) => mind.macModel || mind.apiModel;
export const able = () => hasPlan() || !!mindOnKey();
