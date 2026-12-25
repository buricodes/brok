import * as Config from '../../../config/config.ts';
import { listModels } from '../providers.ts';

const WEB_ADDRESS = /^https?:\/\/[\w.:[\]-]+(\/.*)?$/;
const WANTS_A_KEY = /\b40[13]\b/;
const MOST_MODELS = 60;

const explain = (error: unknown) =>
  WANTS_A_KEY.test((error as Error).message)
    ? 'That server wants a key. Paste it in the second box.'
    : 'Nothing answered at that address. Check that the server is running, and that the address ends in /v1.';

export async function connectServer(address: string | undefined, key?: string) {
  const url = String(address || '')
    .trim()
    .replace(/\/+$/, '');
  if (!url) {
    Config.set({ serverUrl: '', serverModels: [], serverKey: '' });
    return { url: '', models: [] };
  }
  if (!WEB_ADDRESS.test(url)) throw new Error('Enter the address with http:// at the start.');
  const { serverUrl, serverKey } = Config.get();
  const keyToUse = key || (url === serverUrl && serverKey) || '';
  let models: string[];
  try {
    models = await listModels({ provider: 'custom', baseUrl: url, key: keyToUse });
  } catch (error) {
    throw new Error(explain(error));
  }
  Config.set({ serverUrl: url, serverModels: models.slice(0, MOST_MODELS), serverKey: keyToUse });
  return { url, models };
}
