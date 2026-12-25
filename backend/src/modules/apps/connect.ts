import * as Platform from '../../lib/platform.ts';
import { now } from '../../lib/store.ts';
import { Mishaps } from '../routines/index.ts';
import { announceChange } from './announce.ts';
import * as Client from './client/index.ts';
import { faults, joining } from './joining.ts';
import { accountsOf, findApp, freeLabel, kindOf, type LabelledApp } from './names.ts';
import { anotherAccount, appFromLink } from './newApp.ts';
import { settleAsks } from './openAsks.ts';
import { connectedApps, onlyKnownBots, saveApps } from './repository.ts';
import * as SignIn from './signIn/index.ts';
import type { ConnectRequest, JoiningApp } from './types.ts';

const LONGEST_OWN_NAME = 40;

function wantedApp({ id, link, another = false }: ConnectRequest): LabelledApp | null | undefined {
  if (link) return appFromLink(link);
  return another ? anotherAccount(String(id)) : findApp(id);
}

function endJoining(id: string, attempt: JoiningApp) {
  if (joining.get(id) === attempt) joining.delete(id);
}

function startJoining(app: LabelledApp, givenBots: string[]) {
  const known = connectedApps()[app.id];
  const bots = [...new Set([...(known?.bots || []), ...onlyKnownBots(givenBots)])];
  joining.get(app.id)?.stop();
  const attempt: JoiningApp = {
    name: app.name,
    label: app.label || '',
    at: known?.at || now(),
    bots,
    stopped: false,
    stop() {
      attempt.stopped = true;
      endJoining(app.id, attempt);
      SignIn.cancel(app.id);
    },
  };
  joining.set(app.id, attempt);
  faults.delete(app.id);
  announceChange();
  return attempt;
}

function failJoining({ id }: LabelledApp, attempt: JoiningApp, { message }: Error) {
  endJoining(id, attempt);
  if (!attempt.stopped && message) faults.set(id, message);
  announceChange();
  settleAsks(id, false, attempt.stopped ? '' : message);
}

function keepApp(app: LabelledApp, { bots }: JoiningApp, isOpen: boolean) {
  const apps = connectedApps();
  const known = apps[app.id];
  const label = known?.label || app.label || '';
  if (label && !known) for (const first of accountsOf(app.id)) first.label ||= freeLabel(kindOf(app.id), 1);
  apps[app.id] = {
    id: app.id,
    name: app.name,
    ...(label ? { label } : {}),
    url: app.url,
    at: known?.at || now(),
    bots: onlyKnownBots([...new Set([...(known?.bots || []), ...bots])]),
    ...(isOpen ? { open: true } : {}),
    ...(known?.rules ? { rules: known.rules } : {}),
    ...(known?.seen ? { seen: known.seen } : {}),
  };
  saveApps();
}

async function takeOwnName(id: string) {
  const { name } = await Client.hello(connectedApps()[id]!);
  const app = connectedApps()[id];
  if (!app || !name || name.length >= LONGEST_OWN_NAME || /mcp|server/i.test(name)) return;
  app.name = name;
  saveApps();
  announceChange();
}

function finishJoining(app: LabelledApp, attempt: JoiningApp, isOpen: boolean) {
  if (attempt.stopped) return;
  endJoining(app.id, attempt);
  Client.drop(app.id);
  faults.delete(app.id);
  keepApp(app, attempt, isOpen);
  announceChange();
  settleAsks(app.id, true);
  Mishaps.isBack({ app: app.id });
  if (app.id.startsWith('own-')) takeOwnName(app.id).catch(() => {});
}

export async function connect(request: ConnectRequest) {
  const app = wantedApp(request);
  if (!app) throw new Error('Brok does not know that app.');
  const { id } = app;
  const attempt = startJoining(app, request.bots || []);
  try {
    const signIn = await SignIn.begin(id, app.url);
    if (attempt.stopped) {
      SignIn.cancel(id);
      return { id };
    }
    if (signIn.open) {
      finishJoining(app, attempt, true);
      return { id };
    }
    Platform.open(signIn.page);
    signIn.done.then(
      () => finishJoining(app, attempt, false),
      error => failJoining(app, attempt, error),
    );
    return { id };
  } catch (error) {
    const wasStopped = attempt.stopped;
    failJoining(app, attempt, error as Error);
    if (wasStopped) return { id };
    throw error;
  }
}

export function reopen(id: string) {
  const page = SignIn.pageOf(id);
  if (page) Platform.open(page);
  return { ok: !!page };
}

export function cancelJoining(id: string) {
  joining.get(id)?.stop();
  SignIn.cancel(id);
  faults.delete(id);
  announceChange();
  settleAsks(id, false, '');
}

export function disconnect(id: string) {
  joining.get(id)?.stop();
  delete connectedApps()[id];
  faults.delete(id);
  Client.drop(id);
  saveApps();
  announceChange();
  SignIn.forget(id).catch(() => {});
}
