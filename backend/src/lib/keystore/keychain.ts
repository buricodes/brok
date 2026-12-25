import { execFileSync, spawnSync } from 'node:child_process';
import { type KeyPlace, Locked } from './place.ts';

const SECURITY = '/usr/bin/security';
const NOT_FOUND = 44;

const findWords = (service: string, account: string) => [
  'find-generic-password',
  ...['-s', service],
  ...['-a', account],
  '-w',
];
const insideQuotes = (value: string) => value.replace(/["\\]/g, '\\$&');

export const keychain: KeyPlace = {
  read(service, account) {
    try {
      return execFileSync(SECURITY, findWords(service, account), { stdio: ['ignore', 'pipe', 'ignore'] })
        .toString()
        .trim();
    } catch {
      return '';
    }
  },
  look(service, account) {
    const { status, stdout } = spawnSync(SECURITY, findWords(service, account), { encoding: 'utf8' });
    if (status === 0) return stdout.trim();
    if (status === NOT_FOUND) return '';
    throw new Locked('Brok could not open the Keychain just now. Unlock it and try again.');
  },
  write(service, account, value) {
    const order = `add-generic-password -U -s "${service}" -a ${account} -w "${insideQuotes(value)}"\n`;
    spawnSync(SECURITY, ['-i'], { input: order });
  },
  remove(service, account) {
    spawnSync(SECURITY, ['delete-generic-password', '-s', service, '-a', account], { stdio: 'ignore' });
  },
};
