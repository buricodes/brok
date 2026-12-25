import test, { after, beforeEach } from 'node:test';
import path from 'node:path';
import { pass, startFakeClock, stopFakeClock } from '../helpers/fake-clock.mjs';
import { useRecording } from '../helpers/recording.mjs';
import { saidBy, setBotsStage } from './stage.mjs';

process.env.TZ = 'Europe/London';
const stage = await setBotsStage();
const { db } = stage;
const record = useRecording(path.join(import.meta.dirname, 'control-recorded.json'), stage.steady);
const { Control } = await import('../../backend/src/modules/bots/index.ts');
const stopped = [];
Control.wire(id => stopped.push(id));
const MIDDAY = Date.parse('2030-03-10T12:00:00Z');
const HOUR = 3600_000;
const spend = (agentId, costUsd, hoursAgo) => ({ agentId, costUsd, at: MIDDAY - hoursAgo * HOUR });
const state = () => ({
  saved: db.control,
  paused: Control.pausedIds(),
  all: Control.pausedAll(),
  nova: Control.isPaused('nova'),
  stopped: stopped.splice(0),
});

beforeEach(() => {
  startFakeClock(MIDDAY);
  delete db.control;
  db.usage = [
    spend('nova', 2, 1),
    spend('nova', 3, 30),
    spend('scone', 4, 2),
    spend('scone', 0, 3),
    spend('nova', 50, 24 * 12),
    { agentId: 'brok', at: MIDDAY },
  ];
  db.inbox = [];
  for (const id of Object.keys(db.transcripts)) db.transcripts[id] = [];
});
after(stopFakeClock);

test('pausing and waking', async () => {
  record('fresh', state());
  record('pause one', [Control.pause('nova'), state()]);
  record('pause nobody', await saidBy(() => Control.pause('ghost')));
  record('pause all', [Control.pause(), state()]);
  record('wake only one', [Control.wakeOnly('nova'), state()]);
  record('wake another', [Control.wakeOnly('scone'), state()]);
  record('resume all', [Control.resume(), state()]);
  record('resume one that is gone', [Control.resume('ghost'), state()]);
  db.control.paused.ghost = 1;
  record('a deleted one is not listed', state());
});

test('limits for everyone and for one', () => {
  record('caps: none', Control.caps());
  Control.setCaps({ day: '7', month: -3 });
  record('caps: day', Control.caps());
  Control.setCaps({ month: 100 });
  Control.setBotCap('nova', { day: 5 });
  Control.setBotCap('nova', { month: 9 });
  record('caps: both', [Control.caps(), Control.botSpent('nova'), Control.botSpent('ghost')]);
  Control.setBotCap('nova', { day: 'x', month: 0 });
  record('caps: taken away', Control.caps());
});

test('who may not start, and why', () => {
  const why = (caps, bot) => {
    delete db.control;
    Control.setCaps(caps);
    if (bot) Control.setBotCap('nova', bot);
    return ['brok', 'nova', 'scone', 'ghost'].map(id => [id, Control.blocked(id)]);
  };
  record('blocked: no limits', why({}));
  record('blocked: day', why({ day: 6, month: 1 }));
  record('blocked: month', why({ day: 7, month: 9 }));
  record('blocked: one day', why({}, { day: 2, month: 1 }));
  record('blocked: one month', why({}, { day: 3, month: 5 }));
  record('blocked: under', why({ day: 7, month: 10 }, { day: 3, month: 6 }));
  Control.pause('nova');
  record('blocked: paused first', Control.blocked('nova'));
  Control.pause();
  record('blocked: everyone', ['brok', 'scone'].map(Control.blocked));
});

test('a refusal is said in the chat, and a limit also in the inbox now and then', () => {
  const shown = () => ({
    nova: db.transcripts.nova.map(({ body }) => body.text),
    other: db.transcripts['room:x']?.map(({ body }) => body.text),
    inbox: db.inbox.map(({ title, message, section, botId, key, n }) => [
      title,
      message,
      section,
      botId,
      key,
      n,
    ]),
  });
  Control.refuse('nova', null, { reason: 'paused', kind: 'paused' });
  record('refuse: paused', shown());
  const cap = { reason: 'its daily limit of $2', kind: 'cap' };
  Control.refuse('nova', 'room:x', cap);
  record('refuse: limit', shown());
  db.inbox = [];
  pass(6 * HOUR);
  Control.refuse('nova', null, cap);
  record('refuse: soon after', shown());
  pass(1);
  Control.refuse('nova', null, cap);
  record('refuse: much later', shown());
});
