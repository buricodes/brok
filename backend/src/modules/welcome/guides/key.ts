import * as Platform from '../../../lib/platform.ts';
import { Keys } from '../../accounts/index.ts';
import { THINKERS, useKey } from '../brains.ts';
import { KEPT } from '../here.ts';
import { rememberBrain } from '../repository.ts';
import type { Plan } from '../types.ts';

async function keepKey(value: string, service: string) {
  const added = await Keys.add(value, service);
  await useKey(added.id);
}

export const key: Plan = {
  auto: [
    "Open your provider's key page",
    { you: 'Make a key there and paste it here', btn: 'Save key', key: 'API key' },
    'Check that it works',
  ],
  hand: ["Make a key on your provider's website", 'Paste it here'],
  key: 'API key',
  note: KEPT,
  async run(guide, { provider }) {
    const wanted = Keys.SERVICES.find(each => each.id === provider && THINKERS.includes(each.id));
    const service = wanted || Keys.SERVICES[0]!;
    Platform.open(service.url);
    await guide.saved(1, value => keepKey(value, service.id));
    rememberBrain('key');
  },
  async save(value, { provider = '' }) {
    await keepKey(value, THINKERS.includes(provider) ? provider : 'anthropic');
    rememberBrain('key');
  },
};
