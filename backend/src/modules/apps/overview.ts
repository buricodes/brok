import { appState } from './access.ts';
import { CATALOG } from './catalog.ts';
import { faults, joining } from './joining.ts';
import { fullName, kindOf } from './names.ts';
import { botIds, connectedApps, listConnected, mainBot } from './repository.ts';
import * as SignIn from './signIn/index.ts';
import type { ConnectedApp, JoiningApp } from './types.ts';

interface ShownApp {
  id: string;
  kind: string;
  name: string;
  label: string;
  full: string;
  at: number;
  bots: string[];
  state: 'in' | 'out' | 'new';
  wait: boolean;
  fault: string;
}

const showConnected = (app: ConnectedApp, known: string[]): ShownApp => ({
  id: app.id,
  kind: kindOf(app.id),
  name: app.name,
  label: app.label || '',
  full: fullName(app),
  at: app.at,
  bots: app.bots.filter(bot => known.includes(bot)),
  state: appState(app.id) === 'in' ? 'in' : 'out',
  wait: SignIn.waiting(app.id) || joining.has(app.id),
  fault: faults.get(app.id) || '',
});

const showJoining = (id: string, { name, label, at, bots }: JoiningApp): ShownApp => ({
  id,
  kind: kindOf(id),
  name,
  label: label || '',
  full: name,
  at,
  bots,
  state: 'new',
  wait: true,
  fault: '',
});

export function overview() {
  const known = botIds();
  const isNew = ([id]: [string, unknown]) => !connectedApps()[id];
  const apps = [
    ...listConnected().map(app => showConnected(app, known)),
    ...[...joining].filter(isNew).map(([id, attempt]) => showJoining(id, attempt)),
  ];
  return {
    apps: apps.sort((one, other) => other.at - one.at),
    catalog: CATALOG.map(({ id, name, words }) => ({ id, name, words })),
    main: mainBot() || '',
    faults: Object.fromEntries([...faults].filter(isNew)),
  };
}
