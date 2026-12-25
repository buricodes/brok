import * as Config from '../../../config/config.ts';
import type { Config as Settings } from '../../../types/config.ts';
import { Keys } from '../../accounts/index.ts';
import { CLAUDE } from '../../models/index.ts';

export function chooseMind(): Settings | null {
  const settings = Config.get();
  if (Config.apiReady() && settings.apiProvider !== 'ollama') return settings;
  const apiKey = Keys.read('anthropic');
  if (!apiKey) return null;
  return { ...settings, apiProvider: 'anthropic', apiModel: CLAUDE.haiku, macModel: '', apiKey };
}

export const modelOf = (mind: Settings) => mind.macModel || mind.apiModel;
export const able = () => !!chooseMind();
