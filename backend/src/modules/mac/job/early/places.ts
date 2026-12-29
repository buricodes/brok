import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { now } from '../../../../lib/store.ts';

const FOLDERS = [
  '/Applications',
  '/Applications/Utilities',
  '/System/Applications',
  '/System/Applications/Utilities',
  path.join(os.homedir(), 'Applications'),
];
const LOOK_AGAIN_MS = 10 * 60_000;
const HOLDS_SECRETS = /password|keychain|bitwarden|dashlane|lastpass|keeper|authenticator/i;
const OWN = /^brok\b/i;

const AMAZON_ENDINGS: Record<string, string> = {
  'Asia/Kolkata': 'in',
  'Asia/Calcutta': 'in',
  'Asia/Tokyo': 'co.jp',
  'Australia/Sydney': 'com.au',
  'Australia/Melbourne': 'com.au',
  'America/Toronto': 'ca',
  'Europe/London': 'co.uk',
  'Europe/Berlin': 'de',
  'Europe/Vienna': 'de',
  'Europe/Zurich': 'de',
  'Europe/Paris': 'fr',
  'Europe/Rome': 'it',
  'Europe/Madrid': 'es',
  'Europe/Amsterdam': 'nl',
};
const amazonEnding = () => AMAZON_ENDINGS[Intl.DateTimeFormat().resolvedOptions().timeZone] || 'com';

const SITES: Record<string, string> = {
  gmail: 'https://mail.google.com',
  'google calendar': 'https://calendar.google.com',
  'google drive': 'https://drive.google.com',
  'google docs': 'https://docs.google.com',
  'google sheets': 'https://sheets.google.com',
  'google maps': 'https://maps.google.com',
  google: 'https://www.google.com',
  youtube: 'https://www.youtube.com',
  github: 'https://github.com',
  linear: 'https://linear.app',
  notion: 'https://www.notion.so',
  figma: 'https://www.figma.com',
  linkedin: 'https://www.linkedin.com',
  reddit: 'https://www.reddit.com',
  twitter: 'https://x.com',
  instagram: 'https://www.instagram.com',
  facebook: 'https://www.facebook.com',
  whatsapp: 'https://web.whatsapp.com',
  amazon: `https://www.amazon.${amazonEnding()}`,
  netflix: 'https://www.netflix.com',
  wikipedia: 'https://www.wikipedia.org',
  trello: 'https://trello.com',
  chatgpt: 'https://chatgpt.com',
  vercel: 'https://vercel.com',
};

export interface Place {
  name: string;
  target: string;
}

let apps: Place[] = [];
let lookedAt = 0;

const namesIn = (folder: string) => {
  try {
    return fs.readdirSync(folder).filter(name => name.endsWith('.app'));
  } catch {
    return [];
  }
};

function installedApps() {
  if (lookedAt && now() - lookedAt < LOOK_AGAIN_MS) return apps;
  lookedAt = now();
  apps = FOLDERS.flatMap(namesIn)
    .map(file => file.slice(0, -'.app'.length))
    .filter(name => !HOLDS_SECRETS.test(name) && !OWN.test(name))
    .map(name => ({ name: name.toLowerCase(), target: name }));
  return apps;
}

export function knownPlaces(): Place[] {
  const installed = installedApps();
  const names = new Set(installed.map(({ name }) => name));
  const sites = Object.entries(SITES)
    .filter(([name]) => !names.has(name))
    .map(([name, target]) => ({ name, target }));
  return [...installed, ...sites].sort((one, other) => other.name.length - one.name.length);
}
