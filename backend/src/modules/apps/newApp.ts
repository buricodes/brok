import { CATALOG } from './catalog.ts';
import { joining } from './joining.ts';
import { accountsOf, freeLabel, kindOf } from './names.ts';
import { connectedApps, listConnected } from './repository.ts';
import { safeUrl } from './signIn/net.ts';
import type { AnyApp, NewApp } from './types.ts';

const isTaken = (id: string) => !!connectedApps()[id] || joining.has(id);
const withoutSlash = (url: string) => url.replace(/\/$/, '');

function findByLink(url: string) {
  const isSame = (app: AnyApp) => withoutSlash(app.url) === withoutSlash(url);
  return CATALOG.find(isSame) || listConnected().find(isSame);
}

export function appFromLink(link: string): AnyApp {
  const url = safeUrl(String(link).trim());
  const known = findByLink(url.href);
  if (known) return known;
  const host = url.hostname.replace(/^(www|mcp|api|app)\./, '');
  const word = host.split('.').at(-2) || host;
  const base = word.toLowerCase().replace(/[^a-z0-9]/g, '') || 'app';
  let id = 'own-' + base;
  for (let copy = 2; isTaken(id); copy++) id = `own-${base}-${copy}`;
  return { id, name: word.charAt(0).toUpperCase() + word.slice(1), url: url.href };
}

export function anotherAccount(id: string): NewApp {
  const first = connectedApps()[id] || accountsOf(id)[0];
  if (!first) throw new Error('Connect the first account of that app before you add another.');
  if (first.open) throw new Error(`${first.name} has no accounts to choose from.`);
  const kind = kindOf(id);
  let position = 2;
  while (isTaken(`${kind}~${position}`)) position++;
  return {
    id: `${kind}~${position}`,
    name: first.name,
    url: first.url,
    label: freeLabel(kind, position),
  };
}
