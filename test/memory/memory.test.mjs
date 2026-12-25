import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pass, startFakeClock, stopFakeClock } from '../helpers/fake-clock.mjs';
import { useFakeQuickModel } from '../helpers/fake-quick-model.mjs';
import { useRecording } from '../helpers/recording.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';

const box = useSandbox();
const model = useFakeQuickModel();
const steady = text => text.replace(/\bmem_[a-z0-9]{10,}/g, 'mem_ID');
const record = useRecording(path.join(import.meta.dirname, 'memory.json'), steady);
const clips = path.join(process.env.HOME, 'Brok/library/index.json');
let title;
let db;
let Memory;
let changes;
const same = (name, value) => record(`${title}: ${name}`, value);

const TEAM = {
  brok: { id: 'brok', name: 'Brok', kind: 1, avatarColor: 'pink' },
  nova: { id: 'nova', name: 'Nova', kind: 1, purpose: 'News', faceColor: 'red', avatarShape: 'egg' },
  atlas: { id: 'atlas', name: 'Atlas', kind: 1 },
  room: { id: 'room', name: 'Launch', kind: 2, memberAgentIds: ['nova', 'brok', 'nova'] },
};
const clip = (file, topics, more = {}) => ({ file: `/x/${file}`, topics, ...more });

before(async () => {
  box.writeConfig({ boxes: false, ...model.settings });
  box.writeDatabase({ agents: TEAM, settings: { mainAgentId: 'brok' }, transcripts: {} });
  startFakeClock(Date.UTC(2026, 5, 1));
  ({ db } = await import('../../backend/src/lib/store.ts'));
  Memory = await import('../../backend/src/modules/memory/index.ts');
  const Transcript = await import('../../backend/src/lib/transcript.ts');
  Transcript.onStateChanged((agentId, families) => changes.push([agentId, families]));
});
after(stopFakeClock);
beforeEach(context => {
  title = context.name;
  changes = [];
  model.asked.length = 0;
});

test('remembering', () => {
  same('nothing', Memory.propose('nova', '  '));
  same('suggested', Memory.propose('nova', ' Likes tea '));
  same('suggested again', Memory.propose('nova', 'likes TEA'));
  assert.deepEqual(changes, []);
  same('asked for', Memory.propose('nova', 'Has a cat', true));
  same('told', changes);
  same('asked for again', Memory.propose('nova', 'has a cat', true));
  same('waiting', Memory.pendingItems());
  same('known', Memory.confirmed());
  const [tea] = db.memories;
  pass(1000);
  assert.equal(Memory.resolve('mem_no', true), false);
  assert.equal(Memory.resolve(tea.id, true), true);
  assert.equal(Memory.resolve(tea.id, true), false);
  same('kept', db.memories);
  Memory.propose('gone', 'Snores');
  same('from a Bot that is gone', Memory.pendingItems());
  assert.equal(Memory.resolve(db.memories.at(-1).id, false), true);
  same('refused', [db.memories, db.memoryRejects]);
  same('suggested after a no', Memory.propose('nova', 'SNORES', true));
  changes = [];
  assert.equal(Memory.forget('mem_no'), false);
  Memory.forgetQuietly(tea.id);
  assert.deepEqual(changes, []);
  assert.equal(Memory.forget(db.memories[0].id), true);
  assert.equal(changes.length, 4);
  assert.deepEqual(db.memories, []);
});

test('what happens now', () => {
  const from = Date.now();
  pass(5);
  Memory.pulse('nova', 'atlas');
  for (const [one, other] of [
    ['nova', 'nova'],
    ['', 'nova'],
    ['nova', null],
  ])
    Memory.pulse(one, other);
  Memory.step('nova', 'runCommand', 's'.repeat(100), 'npm test');
  Memory.step('nova', undefined, undefined);
  same('since then', Memory.live(from, ['nova']));
  same('since now', Memory.live(String(Date.now()), []));
  for (let count = 0; count < 210; count++) {
    Memory.pulse('nova', `b${count}`);
    Memory.step('nova', 'readFile', count);
  }
  const { events, steps } = Memory.live(null, []);
  same('kept', [events.length, events[0].to, steps.length, steps[0].summary]);
});

test('a quick question', async () => {
  model.answer = () => 'An answer';
  same('answer', await Memory.haiku('Rules', 'Question', { max: 5 }));
  same('asked', model.asked);
  model.answer = () => '';
  same('no answer', await Memory.haiku('Rules', 'Question'));
  model.answer = () => 'An answer';
  const Config = await import('../../backend/src/config/config.ts');
  Config.set({ apiProvider: 'anthropic', apiBaseUrl: '' });
  same('answer of Anthropic', await Memory.haiku('Rules', 'Question'));
  same('asked at Anthropic', model.asked.at(-1));
  Config.set(model.settings);
});

test('the map of everything', async () => {
  same('nearly empty', Memory.graph());
  Object.assign(db, {
    memories: [
      { id: 'm1', text: 'Likes green tea gardens', agentId: 'nova', createdAt: 1 },
      { id: 'm2', text: 'Maybe', agentId: 'nova', createdAt: 2, status: 'proposed' },
      { id: 'm3', text: 'Old', agentId: 'gone', createdAt: 3 },
    ],
    routines: {
      r1: {
        id: 'r1',
        agentId: 'atlas',
        name: 'Gather media',
        prompt: 'Fill the library',
        schedule: '@morning',
        isEnabled: true,
        runs: [{ startedAt: 9 }],
      },
      r2: { id: 'r2', agentId: 'nova', name: 'Tea news', prompt: 'x', isEnabled: false, runs: [] },
      r3: { id: 'r3', agentId: 'gone', name: 'Lost' },
    },
    inbox: [
      {
        id: 'i1',
        botId: 'nova',
        botName: 'Nova',
        title: 'Gardens open',
        message: 'Green gardens',
        at: 1,
        section: 'heads',
      },
      { id: 'i2', botId: 'gone', botName: 'Gone', title: '', message: 'Tea', at: 2, section: 'done' },
    ],
    emailAccounts: [{ address: 'sam@example.com' }, { provider: 'iCloud' }, {}],
    tasks: { nova: [{ id: 't1', name: 'Plant gardens' }], atlas: [], gone: [{ id: 't2', name: 'x' }] },
  });
  fs.mkdirSync(path.dirname(clips), { recursive: true });
  fs.writeFileSync(clips, '{}');
  same('without clips', Memory.graph());
  const many = Array.from({ length: 14 }, (_, count) => clip(`many${count}.png`, [`topic${count}`]));
  const list = [
    clip('a.mp4', ['Cats', 'cat', 'general'], { scene: ['one', 'two', 'three'], type: 'video' }),
    clip('b.png', ['cat ', 'ai']),
    clip('c.png', ['AI', 'iPhone']),
    clip('d.png', ['general']),
    { topics: [] },
    {},
    ...many,
  ];
  fs.writeFileSync(clips, JSON.stringify(list));
  same('with clips', Memory.graph());
  assert.match(Memory.live(0, []).ver, /^\d+(\.\d+)?:3:2:3:4$/);
  same('who keeps the clips', Memory.libraryOwner([TEAM.nova, TEAM.atlas]));
  same('nobody', Memory.libraryOwner([]) ?? 'nobody');
});

test('asking the map', async () => {
  await assert.rejects(Memory.ask(' '), { message: 'Ask something first.' });
  for (const answer of [
    'Well: {"answer":" You like tea. ","ids":[0,"1",999,"x"]} ',
    '{"answer":"","ids":3}',
    'Only words',
    '',
  ]) {
    model.answer = () => answer;
    same(`answer ${answer}`, await Memory.ask(' What do I like? '));
  }
  same('asked', model.asked[0].question);
});
