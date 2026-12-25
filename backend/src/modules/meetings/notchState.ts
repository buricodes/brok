import { now } from '../../lib/store.ts';
import * as Live from './live/index.ts';
import { offers } from './offers.ts';
import { findBot, findMeeting, listMeetings } from './repository.ts';
import type { Meeting, Todo } from './types.ts';

const LAST_LINES = 2;

function dropOldOffers() {
  const time = now();
  if (offers.call && offers.call.until < time) offers.call = null;
  if (offers.ready && offers.ready.until < time) offers.ready = null;
}

function offerHelp(todo: Todo[]) {
  const offered = todo.find(({ bot }) => bot && findBot(bot));
  if (!offered) return null;
  const { id, bot, task, given } = offered;
  return { todo: id, botId: bot, bot: findBot(bot)!.name, task, given: !!given };
}

function describeDone({ id, title, notes }: Meeting) {
  const { sections, todo } = notes!;
  const yours = todo.filter(({ who }) => who === 'you');
  return {
    mode: 'done',
    id,
    title,
    decisions: sections.find(({ key }) => key === 'decisions')?.rows.length || 0,
    yours: yours.length,
    theirs: todo.length - yours.length,
    offer: offerHelp(yours),
  };
}

export function notchState() {
  Live.sawNotch();
  const live = Live.view(LAST_LINES);
  dropOldOffers();
  if (live) return { mode: 'live', ...live, pad: undefined };
  const writing = listMeetings().find(({ state }) => state === 'writing');
  if (writing) return { mode: 'writing', id: writing.id };
  if (offers.call) return { mode: 'ask', app: offers.call.app, title: offers.call.title };
  const done = offers.ready && findMeeting(offers.ready.id);
  return done ? describeDone(done) : null;
}
