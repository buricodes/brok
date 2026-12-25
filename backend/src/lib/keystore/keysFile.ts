import fs from 'node:fs';
import path from 'node:path';
import { type KeyPlace, Locked } from './place.ts';

const nameOf = (service: string, account: string) => `${service}/${account}`;

export function keysFile(file: string): KeyPlace {
  const load = (): Record<string, string> => JSON.parse(fs.readFileSync(file, 'utf8'));
  const loadOrEmpty = (): Record<string, string> => {
    try {
      return load();
    } catch {
      return {};
    }
  };
  const store = (keys: Record<string, string>) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(keys), { mode: 0o600 });
    fs.chmodSync(file, 0o600);
  };
  return {
    read: (service, account) => loadOrEmpty()[nameOf(service, account)] || '',
    look(service, account) {
      if (!fs.existsSync(file)) return '';
      try {
        return load()[nameOf(service, account)] || '';
      } catch {
        throw new Locked('Brok could not read its saved keys.');
      }
    },
    write(service, account, value) {
      const keys = loadOrEmpty();
      keys[nameOf(service, account)] = value;
      store(keys);
    },
    remove(service, account) {
      const keys = loadOrEmpty();
      delete keys[nameOf(service, account)];
      store(keys);
    },
  };
}
