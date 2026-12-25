import fs from 'node:fs';
import path from 'node:path';
import * as KeyStore from '../lib/keystore.ts';
import * as Platform from '../lib/platform.ts';
import type { Config, SecretName } from '../types/config.ts';

const FILE = process.env.BROK_CONFIG || path.join(Platform.DATA, 'config.json');
const SECRETS: SecretName[] = ['apiKey', 'deepgramKey', 'serverKey'];
const KEYCHAIN = 'Brok Settings';

function load(): Config {
  try {
    return JSON.parse(fs.readFileSync(FILE, 'utf8'));
  } catch {
    return {};
  }
}

export const settings = load();
export const secrets: Partial<Record<SecretName, string>> = {};

const isSecret = (name: string): name is SecretName => (SECRETS as string[]).includes(name);

function persist() {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(settings, null, 2), { mode: 0o600 });
  fs.chmodSync(FILE, 0o600);
}

function keepSecret(name: SecretName, value: unknown) {
  const text = String(value || '');
  if (text) KeyStore.write(KEYCHAIN, name, text);
  else KeyStore.remove(KEYCHAIN, name);
  secrets[name] = text;
}

function loadSecret(name: SecretName) {
  const inFile = settings[name];
  if (!inFile) {
    delete settings[name];
    secrets[name] = KeyStore.read(KEYCHAIN, name);
    return false;
  }
  try {
    keepSecret(name, inFile);
    delete settings[name];
    return true;
  } catch {
    secrets[name] = inFile;
    return false;
  }
}

function loadSecrets() {
  const movedOut = SECRETS.filter(loadSecret);
  if (!movedOut.length) return;
  try {
    persist();
  } catch {}
}
loadSecrets();

export const get = (): Config => ({ ...settings, ...secrets });

export function set(patch: Config) {
  for (const [name, value] of Object.entries(patch)) {
    if (value === undefined) continue;
    if (isSecret(name)) keepSecret(name, value);
    else (settings as Record<string, unknown>)[name] = value;
  }
  persist();
  return get();
}
