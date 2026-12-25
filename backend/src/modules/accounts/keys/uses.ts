import * as Config from '../../../config/config.ts';
import * as Media from '../../media/index.ts';
import * as Deepgram from '../../voice/deepgram.ts';
import { usesKey } from '../inUse.ts';
import { allBots, isKey, mainBotId } from '../repository.ts';
import { SERVICES } from './services.ts';
import { read } from './store.ts';
import type { KeyUse } from '../types.ts';

function thinksWith(id: string) {
  const bots = allBots();
  return (
    (Config.get().apiProvider === id && Config.apiReady()) ||
    bots.some(bot => bot.brain?.provider === id) ||
    (id === 'anthropic' && bots.some(bot => isKey(bot.account)))
  );
}
function usesOf(id: string): Record<KeyUse, boolean> {
  const media = Media.current();
  return {
    thinking: thinksWith(id),
    voice: id === 'deepgram' && Deepgram.enabled(),
    pictures: media.image === id,
    video: media.video === id,
  };
}

export const state = () =>
  SERVICES.map(service => {
    const { id, does } = service;
    const key = read(id);
    const uses = usesOf(id);
    return {
      ...service,
      last4: key ? key.slice(-4) : '',
      uses: does.filter(use => key && uses[use]),
      models: Media.PROVIDERS[id] ? Media.modelsOf(id) : null,
    };
  });

export function whoNeeds(id: string, key: string) {
  const runsOnPlanKey = (botId: string) => id === 'anthropic' && botId !== mainBotId() && usesKey(botId, key);
  const bots = allBots().filter(({ kind }) => kind !== 2);
  const names = bots
    .filter(bot => bot.brain?.provider === id || (!bot.brain && runsOnPlanKey(bot.id)))
    .map(({ name }) => name);
  if (Config.get().routineBrain?.provider === id) names.push('Routines');
  return names;
}
