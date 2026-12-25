import { connectedApps, isBot, listConnected, saveApps } from './repository.ts';
import { announceChange } from './announce.ts';
import { accountsOf, fullName } from './names.ts';
import * as Vault from './vault.ts';

const LONGEST_LABEL = 40;

function hasSignIn(id: string) {
  try {
    return !!Vault.read(id);
  } catch {
    return true;
  }
}

export function isSignedIn(id: string) {
  const app = connectedApps()[id];
  return !!app && !app.out && (app.open || hasSignIn(id));
}
export const mayUse = (id: string, botId: string) =>
  isSignedIn(id) && connectedApps()[id]!.bots.includes(botId);
export const namesFor = (botId: string) =>
  listConnected()
    .filter(({ id }) => mayUse(id, botId))
    .map(fullName);

export function appState(id: string) {
  const app = connectedApps()[id];
  if (!app) return 'gone';
  return app.out || !isSignedIn(id) ? 'out' : 'in';
}

export function setBots(id: string, bots: string[]) {
  const app = connectedApps()[id];
  if (!app) throw new Error('That app is not connected.');
  app.bots = [...new Set(bots)].filter(isBot);
  saveApps();
  announceChange();
}

export function rename(id: string, given: unknown) {
  const app = connectedApps()[id];
  const label = String(given || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, LONGEST_LABEL);
  if (!app) throw new Error('That app is not connected.');
  if (!label) throw new Error('Give the account a name.');
  const isTaken = accountsOf(id).some(
    other => other !== app && (other.label || '').toLowerCase() === label.toLowerCase(),
  );
  if (isTaken) throw new Error('Another account already has that name.');
  app.label = label;
  saveApps();
  announceChange();
}
