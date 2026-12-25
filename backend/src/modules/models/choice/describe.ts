import * as Platform from '../../../lib/platform.ts';
import type { Choice, Described } from '../types.ts';
import { NAMES, familyOf, knownFamily } from '../claudeFamilies.ts';

const WHERE = {
  plan: 'on your plan',
  key: 'on a key',
  local: Platform.MAC ? 'on this Mac' : 'on this computer',
  server: 'on your server',
};

function nameOf({ via, provider, model }: Choice) {
  if (via === 'plan' || provider === 'anthropic')
    return NAMES[knownFamily(model) || familyOf(model)] || model;
  return String(model).split('/').pop()!;
}

export const describe = (choice: Choice): Described => ({
  via: choice.via,
  model: choice.model,
  provider: choice.provider || '',
  account: choice.account || '',
  name: nameOf(choice),
  where: WHERE[choice.via],
});
