import { Mishaps } from '../routines/index.ts';
import { appState, mayUse } from './access.ts';
import { accountsOf, findApp, fullName, type LabelledApp } from './names.ts';
import { connectedApps } from './repository.ts';
import type { AnyApp, ConnectedApp } from './types.ts';

export const reportSignedOut = (botId: string, { id, name }: AnyApp) =>
  Mishaps.tell(botId, { kind: 'signin', what: `${name} has signed you out.`, site: name, app: id });

function isNamedInFull(app: LabelledApp, wanted: unknown) {
  const names = [app.id.includes('~') ? app.id : fullName(app), fullName(app), `${app.name} ${app.label}`];
  return names.some(name => name.toLowerCase() === String(wanted).trim().toLowerCase());
}

export function pickApp(botId: string, wanted: unknown, isExact = false): ConnectedApp {
  const found = findApp(wanted);
  const app = found && connectedApps()[found.id];
  if (!app)
    throw new Error(
      `${found?.name || wanted || 'That app'} is not connected. Use connect_app to ask the user for it.`,
    );
  const usable = accountsOf(app.id).filter(({ id }) => mayUse(id, botId));
  const isNamed = isExact || isNamedInFull(found, wanted);
  const canUseAnother = !isNamed && usable.length > 0;
  if (!canUseAnother && appState(app.id) === 'out') {
    reportSignedOut(botId, found);
    throw new Error(
      `The user is signed out of ${fullName(found)}. Use connect_app to ask them to sign in again.`,
    );
  }
  if (usable.length > 1 && !isNamed)
    throw new Error(
      `The user has ${usable.length} ${found.name} accounts you may use: ${usable.map(fullName).join(', ')}. Give the full name in app. Take the one that fits what the user asked or what you remember. If you cannot tell, ask once with ask_user, then keep the answer with remember.`,
    );
  if (usable.length === 1 && !isNamed) return usable[0]!;
  if (!mayUse(app.id, botId))
    throw new Error(`The user has not let you use ${fullName(found)}. Use connect_app to ask.`);
  return app;
}
