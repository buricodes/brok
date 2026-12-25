import { CATALOG } from './catalog.ts';
import { connectedApps, listConnected } from './repository.ts';
import type { AnyApp, ConnectedApp } from './types.ts';

export type LabelledApp = AnyApp & { label?: string };

const ORDER = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth'];

export const kindOf = (id: string) => String(id).split('~')[0]!;
export const accountsOf = (id: string) => listConnected().filter(app => kindOf(app.id) === kindOf(id));
export const fullName = (app: LabelledApp) =>
  app.label && accountsOf(app.id).length > 1 ? `${app.name} (${app.label})` : app.name;

const lettersOf = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

export function findApp(wanted: unknown): AnyApp | null | undefined {
  const name = String(wanted || '')
    .trim()
    .toLowerCase();
  if (!name) return null;
  const isWanted = (other: string) => lettersOf(other) === lettersOf(name);
  const hasLabel = (app: ConnectedApp) =>
    app.label && [fullName(app), `${app.name} ${app.label}`].some(isWanted);
  return (
    connectedApps()[name] ||
    listConnected().find(hasLabel) ||
    listConnected().find(app => isWanted(app.name)) ||
    CATALOG.find(app => app.id === name || isWanted(app.name)) ||
    (/confluence|atlassian/.test(name) ? CATALOG.find(({ id }) => id === 'jira') : null)
  );
}

export function freeLabel(kind: string, from: number) {
  let position = from;
  let label: string;
  do {
    label = `${ORDER[position - 1] || position} account`;
    position++;
  } while (accountsOf(kind).some(app => app.label === label));
  return label;
}
