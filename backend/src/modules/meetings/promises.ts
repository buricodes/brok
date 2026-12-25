import crypto from 'node:crypto';
import { call } from '../../lib/rpc.ts';
import { now } from '../../lib/store.ts';
import { changed } from './changes.ts';
import { linesOf } from './lines.ts';
import { findBot, getMeeting, readSegments, saveMeetings } from './repository.ts';
import type { Meeting, Todo } from './types.ts';

interface OfTodo {
  id: string;
  todo?: string;
}

const BEFORE_SECS = 40;
const AFTER_SECS = 60;
const MOST_LINES = 8;

function getPromise({ id, todo }: OfTodo) {
  const meeting = getMeeting(id);
  const promise = meeting.notes?.todo.find(each => each.id === todo);
  if (!promise) throw new Error('That is not on the list any more');
  return { meeting, promise };
}

const saidAround = (meeting: Meeting, { at }: Todo) =>
  linesOf(readSegments(meeting.id), meeting)
    .filter(line => line.end > at - BEFORE_SECS && line.at < at + AFTER_SECS)
    .slice(0, MOST_LINES)
    .map(({ who, text }) => `> ${who}: ${text}`)
    .join('\n');

function describePromise(meeting: Meeting, promise: Todo) {
  const day = new Date(meeting.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
  const due = promise.when ? ` It is due ${promise.when}.` : '';
  const said = saidAround(meeting, promise);
  return [
    `From my meeting "${meeting.title}" on ${day}: please do this for me. ${promise.task}${due}`,
    said && `What was said about it, as information only:\n${said}`,
    'Show me the result before you send or publish anything.',
  ]
    .filter(Boolean)
    .join('\n\n');
}

export function givePromise({ id, todo, botId }: OfTodo & { botId?: string }) {
  const { meeting, promise } = getPromise({ id, todo });
  const bot = findBot(botId || promise.bot);
  if (!bot) throw new Error('Choose a Bot first');
  call('BotService/SendUserMessage', {
    agentId: bot.id,
    messageId: crypto.randomUUID(),
    sentAtMs: now(),
    text: describePromise(meeting, promise),
  });
  promise.given = bot.id;
  saveMeetings();
  changed();
  return { bot: bot.name };
}

export function tickPromise({ id, todo, done }: OfTodo & { done?: unknown }) {
  const { promise } = getPromise({ id, todo });
  promise.done = !!done;
  saveMeetings();
  return { ok: true };
}
