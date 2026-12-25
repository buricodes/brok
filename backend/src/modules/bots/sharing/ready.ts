import { call } from '../../../lib/rpc.ts';
import * as Transcript from '../../../lib/transcript.ts';
import * as Engine from '../../engine/index.ts';
import type { MadeBot } from '../../hire/types.ts';
import * as Routines from '../../routines/index.ts';
import * as Skills from '../../skills/index.ts';
import { READY } from '../readyBots.ts';
import { everyoneAndRooms, rowsOf } from '../repository.ts';
import type { ReadyBot } from '../types.ts';
import { makeNewcomer } from './newcomer.ts';
import { sharedBot } from './sharedTexts.ts';

const GONE = 3;

const madeFrom = (readyId: string) => everyoneAndRooms().find(({ freshFrom }) => freshFrom === readyId);
export const spokenTo = (id: string) => rowsOf(id).some(({ body }) => body.kind === 'message');

export const listReady = () =>
  READY.map(({ instructions: _, routines, words: _words, topic: _topic, ...shown }) => ({
    ...shown,
    routines: routines.length,
    have: madeFrom(shown.id)?.id || '',
  }));

export const addReady = (ready: ReadyBot | MadeBot) => madeFrom(ready.id) || makeNewcomer(ready, 'ready');
export function addReadyById(id: unknown) {
  const ready = READY.find(known => known.id === id);
  if (!ready) throw new Error('No such Bot');
  return addReady(ready);
}

export function undoReady(id: unknown) {
  const bot = sharedBot(id);
  if (!bot.freshFrom || spokenTo(bot.id))
    throw new Error(`You already talked to ${bot.name}. Delete it from its Details if you do not want it.`);
  for (const routine of Routines.forAgent(bot.id)) Routines.remove(routine.id);
  for (const skill of Skills.list(bot.id)) Skills.remove(bot.id, skill.id);
  call('BotService/DeleteAgent', { id: bot.id });
  Transcript.emitRoster(bot.id, GONE);
}

export function sayHello(id: unknown) {
  const bot = sharedBot(id);
  if (spokenTo(bot.id)) return;
  const first = bot.firstJob || READY.find(ready => ready.id === bot.freshFrom)?.first;
  const next = first
    ? ` Then offer your first job: “${first}”. If you need an app or email account for it that is not connected yet, say which one.`
    : ' Then ask what they would like help with first.';
  Engine.sendUserMessage(
    bot.id,
    `[Brok system] The user just added you and came to say hello. Introduce yourself in two short, warm sentences.${next} Do not start before they say yes, and do not use any tools now.`,
  );
}
