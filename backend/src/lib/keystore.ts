import path from 'node:path';
import { keychain } from './keystore/keychain.ts';
import { keysFile } from './keystore/keysFile.ts';
import { secretTool } from './keystore/secretTool.ts';
import * as Platform from './platform.ts';

export { Locked } from './keystore/place.ts';

function choosePlace() {
  const chosenFile = process.env.BROK_KEYS_FILE;
  if (chosenFile) return keysFile(chosenFile);
  if (Platform.MAC) return keychain;
  if (Platform.LINUX && Platform.has('secret-tool')) return secretTool;
  return keysFile(path.join(Platform.DATA, 'keys.json'));
}
const place = choosePlace();

const canBeStored = (service: string, account: string, value: string) =>
  !/[\n\r]/.test(value) && !/["\n\\]/.test(service) && !/["\n\\\s]/.test(account);

export const read = (service: string, account: string) => place.read(service, account);
export const look = (service: string, account: string) => place.look(service, account);
export const remove = (service: string, account: string) => place.remove(service, account);

export function write(service: string, account: string, value: unknown) {
  const text = String(value || '');
  if (!canBeStored(service, account, text)) throw new Error('That key has characters that cannot be stored.');
  place.write(service, account, text);
  if (read(service, account) !== text) throw new Error('Could not save the key.');
}
