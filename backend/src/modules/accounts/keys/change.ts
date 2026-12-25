import * as Config from '../../../config/config.ts';
import * as Media from '../../media/index.ts';
import { listModels, PROVIDERS } from '../../models/index.ts';
import * as Deepgram from '../../voice/deepgram.ts';
import { dropKey } from '../change.ts';
import { swapKey } from '../inUse.ts';
import { saveAccounts } from '../repository.ts';
import { serviceOf, whose } from './services.ts';
import { forget, read, store } from './store.ts';
import { whoNeeds } from './uses.ts';

const FIRST_MODEL: Record<string, string> = { anthropic: 'claude-haiku-5-5' };
const REFUSED = /\b(400|401|403)\b/;

function plainProblem(id: string, { message }: Error) {
  const { name } = serviceOf(id);
  return REFUSED.test(message)
    ? `${name} did not accept that key.`
    : `Could not reach ${name} to check the key. Try again.`;
}
async function check(id: string, key: string) {
  if (id === 'deepgram') return Deepgram.check(key);
  if (!PROVIDERS[id]) return Media.check(id, key);
  return listModels({ provider: id, key }).catch((error: Error) => {
    throw new Error(plainProblem(id, error));
  });
}

export async function add(value: unknown, wanted?: string) {
  const key = String(value || '').trim();
  const id = whose(key) || wanted;
  if (!id) throw new Error('Brok does not know this key. Press Add next to the service it is for.');
  await check(id, key);
  const { apiProvider } = Config.get();
  if (id === 'anthropic') swapKey(read(id), key);
  store(id, key);
  if (apiProvider === id) Config.set({ apiKey: key });
  else if (!Config.apiReady() && FIRST_MODEL[id])
    Config.set({ apiProvider: id, apiModel: FIRST_MODEL[id], apiKey: key });
  return { id };
}

export function remove(id: string) {
  const { name } = serviceOf(id);
  const { apiProvider, planOut } = Config.get();
  const key = read(id);
  const needed = whoNeeds(id, key);
  if (needed.length)
    throw new Error(
      `${needed.join(' and ')} ${needed.length > 1 ? 'think' : 'thinks'} with this key. Choose another model first.`,
    );
  forget(id);
  if (apiProvider === id) Config.set({ apiKey: '' });
  if (id === 'anthropic') {
    dropKey(key);
    if (planOut === 'key') Config.set({ planOut: 'wait' });
  }
  saveAccounts();
  return { removed: name };
}
