import * as Config from '../../../config/config.ts';
import { Accounts, Keys } from '../../accounts/index.ts';
import type { Agent } from '../../../types/data.ts';
import { NAMES, knownFamily } from '../claudeFamilies.ts';
import * as Found from '../found/index.ts';
import * as Ollama from '../ollama/index.ts';
import { isLeadBot, listBots } from '../repository.ts';
import { choiceOf } from './choice.ts';
import { describe } from './describe.ts';

const showBot = (agent: Agent) => ({
  id: agent.id,
  name: agent.name,
  purpose: agent.purpose || '',
  color: agent.faceColor || agent.avatarColor || '',
  shape: agent.avatarShape || '',
  main: isLeadBot(agent.id),
  brain: describe(choiceOf(agent.id)),
});

const thinkingKeys = () =>
  Keys.SERVICES.filter(service => service.does.includes('thinking') && Keys.read(service.id)).map(
    ({ id, name }) => ({ id, name }),
  );

export async function state() {
  const settings = Config.get();
  const [ollama, found, plan] = await Promise.all([Ollama.state(), Found.state(), Accounts.menuStatus()]);
  return {
    ollama,
    found,
    plan,
    claude: !!Config.claudeBin(),
    mode: Config.mode(),
    bots: listBots().map(showBot),
    defaultModel: knownFamily(settings.botModel) || 'opus',
    routines: settings.routineBrain ? describe(settings.routineBrain) : null,
    planOut: { how: settings.planOut || 'wait', model: settings.planOutModel || '' },
    server: { url: settings.serverUrl || '', models: settings.serverModels || [] },
    keys: thinkingKeys(),
    names: NAMES,
  };
}
