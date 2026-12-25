import * as Config from '../../../config/config.ts';
import * as KeyStore from '../../../lib/keystore.ts';
import * as Media from '../../media/index.ts';

const SERVICE = 'Brok Keys';
const known = new Map<string, string>();

export function read(id: string): string {
  const { deepgramKey, apiProvider, apiKey } = Config.get();
  if (id === 'deepgram') return deepgramKey || '';
  if (apiProvider === id && apiKey) return apiKey;
  if (Media.PROVIDERS[id]) return Media.keyOf(id);
  if (!known.has(id)) known.set(id, KeyStore.read(SERVICE, id));
  return known.get(id)!;
}

export function store(id: string, key: string) {
  if (id === 'deepgram') Config.set({ deepgramKey: key });
  else if (Media.PROVIDERS[id]) Media.storeKey(id, key);
  else {
    KeyStore.write(SERVICE, id, key);
    known.set(id, key);
  }
}

export function forget(id: string) {
  if (id === 'deepgram') Config.set({ deepgramKey: '' });
  else if (Media.PROVIDERS[id]) Media.storeKey(id, '');
  else {
    KeyStore.remove(SERVICE, id);
    known.delete(id);
  }
}
