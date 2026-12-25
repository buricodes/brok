import { rid } from '../../lib/store.ts';
import * as Transcript from '../../lib/transcript.ts';
import { Attention } from '../approvals/index.ts';
import { isSignedIn, mayUse } from './access.ts';
import { announceChange } from './announce.ts';
import { CATALOG, catalogNames } from './catalog.ts';
import { cancelJoining, connect, reopen } from './connect.ts';
import { joining } from './joining.ts';
import { findApp, fullName } from './names.ts';
import { endAsk, endAsksOf, findAsk, keepAsk, letIn, patchAsk, type OpenAsk } from './openAsks.ts';
import { connectedApps, findBot, listConnected, onlyKnownBots } from './repository.ts';
import type { AnyApp, AppAsk, AskReply, AskRequest, BriefApp } from './types.ts';

const MOST_OPTIONS = 6;
const USUAL_OPTIONS = 5;
const LONGEST_REASON = 240;
const LONGEST_QUESTION = 120;

const briefOf = (app: AnyApp): BriefApp => ({
  id: app.id,
  name: connectedApps()[app.id] ? fullName(app) : app.name,
  has: isSignedIn(app.id),
});
const shorten = (words: unknown, longest: number) =>
  String(words || '')
    .trim()
    .slice(0, longest);

function readOptions(given: unknown[]) {
  const found = given.map(findApp).filter(app => !!app);
  return found
    .filter((app, index) => found.findIndex(({ id }) => id === app.id) === index)
    .slice(0, MOST_OPTIONS);
}

function usualOptions() {
  const others = CATALOG.filter(({ id }) => !connectedApps()[id]);
  return [...listConnected(), ...others].slice(0, USUAL_OPTIONS);
}

function buildAsk(botId: string, request: AskRequest, app: AnyApp | null | undefined, options: AnyApp[]) {
  const ask: AppAsk = {
    status: app ? 'ask' : 'choose',
    app: app ? briefOf(app) : null,
    why: shorten(request.why, LONGEST_REASON),
    question: shorten(request.question, LONGEST_QUESTION) || 'Which app should I use?',
    options: (options.length ? options : usualOptions()).map(briefOf),
    bots: [botId],
    fault: '',
  };
  return ask;
}

function tellUser(id: string, botId: string, { why, question }: AppAsk, app: AnyApp | null | undefined) {
  const botName = findBot(botId)?.name || 'The Bot';
  Attention.addPending({
    id,
    botId,
    botName,
    kind: 'app',
    summary: app ? `${why || `It wants to use ${app.name}.`}` : question,
    said: app
      ? `Hey, ${botName} would like to use ${app.name}. You can let it in from its chat.`
      : `Hey, ${botName} wants to know which app to use.`,
  });
}

export function askUser(agentId: string, request: AskRequest): Promise<string> {
  const app = findApp(request.app);
  const options = readOptions(request.options || []);
  if (request.app && !app && !options.length)
    return Promise.resolve(
      `Brok has no direct sign in for ${request.app}. It can connect: ${catalogNames()}. Slack, Gmail, Google Sheets, GitHub and thousands more work through Zapier, so you may ask for Zapier and say that in why. For email use connect_email.`,
    );
  if (app && mayUse(app.id, agentId))
    return Promise.resolve(`You already have ${fullName(app)}. Use app_tools, then use_app.`);
  endAsksOf(agentId, 'Replaced by a newer request.');
  const id = rid('app_');
  const ask = buildAsk(agentId, request, app, options);
  const row = Transcript.append(agentId, {
    id,
    kind: 'send-message',
    message: { type: 'app-ask', ask: { ...ask } },
  });
  tellUser(id, agentId, ask, app);
  return new Promise(resolve => keepAsk({ id, agentId, row, ask, resolve }));
}

function pickApp(open: OpenAsk, wanted: unknown) {
  const app = findApp(wanted);
  if (!app) throw new Error('Brok does not know that app.');
  patchAsk(open, { app: briefOf(app), status: 'ask', picked: true, fault: '' });
}

function refuse(open: OpenAsk) {
  const { app, status } = open.ask;
  if (app && status === 'wait') {
    joining.get(app.id)?.stop();
    announceChange();
  }
  endAsk(
    open,
    'no',
    `The user said not now${app ? ` to ${app.name}` : ''}. Do not ask again for this job. Say in one short line how you carry on without it, then carry on.`,
  );
}

async function connectFor(open: OpenAsk) {
  const { app, status } = open.ask;
  if (!app || status === 'wait') return;
  if (isSignedIn(app.id)) return letIn(open);
  patchAsk(open, { status: 'wait', fault: '' });
  await connect({ id: app.id, bots: open.ask.bots }).catch(() => {});
}

export async function reply({ id, act, app, bots }: AskReply) {
  const open = findAsk(id);
  if (!open) throw new Error('This request is no longer open.');
  if (Array.isArray(bots)) open.ask.bots = onlyKnownBots([...new Set([open.agentId, ...bots])]);
  if (act === 'pick') return pickApp(open, app);
  if (act === 'back') return patchAsk(open, { status: 'choose', app: null, fault: '' });
  if (act === 'bots') return patchAsk(open, {});
  if (act === 'no') return refuse(open);
  if (act === 'cancel') return cancelJoining(open.ask.app!.id);
  if (act === 'reopen') return reopen(open.ask.app!.id);
  if (act === 'connect') return connectFor(open);
}

export const cancel = (agentId: string) => endAsksOf(agentId, 'No longer needed.');
