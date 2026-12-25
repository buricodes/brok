import { Attention } from '../approvals/index.ts';
import { announceChange } from './announce.ts';
import * as Client from './client/index.ts';
import { joining } from './joining.ts';
import { fullName } from './names.ts';
import { listConnected, mainBot, saveApps } from './repository.ts';
import * as SignIn from './signIn/index.ts';
import type { ConnectedApp } from './types.ts';
import * as Vault from './vault.ts';

const RENEW_AFTER_MS = 20 * 3600_000;
const CHECK_EVERY_MS = 30 * 60_000;
const FIRST_CHECK_MS = 60_000;

function noticeSignedOut(app: ConnectedApp, isQuiet = false) {
  if (app.out) return;
  app.out = true;
  Vault.remove(app.id);
  Client.drop(app.id);
  saveApps();
  announceChange();
  if (isQuiet) return;
  Attention.pushAlert({
    botId: mainBot(),
    botName: 'Brok',
    title: `${fullName(app)} signed you out`,
    message: `Sign in again in Settings, Apps, so your Bots can use ${fullName(app)}.`,
    level: 'attention',
  });
}

export async function whileSignedIn<Result>(
  app: ConnectedApp,
  work: () => Promise<Result>,
  isQuiet?: boolean,
): Promise<Result> {
  try {
    return await work();
  } catch (error) {
    if (!(error instanceof SignIn.SignedOut)) throw error;
    noticeSignedOut(app, isQuiet);
    throw new Error(
      `${fullName(app)} has signed the user out. Use connect_app to ask them to sign in again.`,
    );
  }
}

async function renewIfOld(app: ConnectedApp) {
  const signIn = Vault.read(app.id);
  if (!signIn) return;
  const renew = () => SignIn.token(app.id, '', Date.now() - (signIn.at || 0) > RENEW_AFTER_MS);
  await whileSignedIn(app, renew, !signIn.refresh);
}

export async function keepIn() {
  for (const app of listConnected()) {
    if (app.open || app.out || joining.has(app.id)) continue;
    try {
      await renewIfOld(app);
    } catch {}
  }
}

export function startKeepingIn() {
  setInterval(keepIn, CHECK_EVERY_MS).unref();
  setTimeout(keepIn, FIRST_CHECK_MS).unref();
}
