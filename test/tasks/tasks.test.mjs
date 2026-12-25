import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pass, settle, startFakeClock, stopFakeClock } from '../helpers/fake-clock.mjs';
import { useRecording } from '../helpers/recording.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';

const START = Date.UTC(2026, 5, 1, 9);
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const box = useSandbox();
const numbers = new Map();
const numbered = id => {
  if (!numbers.has(id)) numbers.set(id, numbers.size + 1);
  return numbers.get(id);
};
const steady = text =>
  text.replaceAll(box.folder, '/folder').replace(/tsk_[\w-]{10,}/g, id => `tsk_${numbered(id)}`);
const record = useRecording(path.join(import.meta.dirname, 'tasks.json'), steady);
const TEAM = {
  agents: {
    brok: { id: 'brok', name: 'Brok', kind: 1 },
    nova: { id: 'nova', name: 'Nova', kind: 1, purpose: 'Finds the news' },
    atlas: { id: 'atlas', name: 'Atlas', kind: 1 },
    room: { id: 'room', name: 'Launch', kind: 2 },
  },
  settings: { mainAgentId: 'brok' },
  transcripts: {},
};
const writer = { asked: [], answer: () => '' };
const WRITER_SETTINGS = {
  apiProvider: 'custom',
  apiModel: 'small-writer',
  apiBaseUrl: 'http://127.0.0.1:1/v1',
  apiKey: 'made-up',
};
globalThis.fetch = async (address, { body }) => {
  const [system, user] = JSON.parse(body).messages.map(message => message.content);
  writer.asked.push({ system, user });
  const content = writer.answer({ system, user });
  if (content === null) throw new Error('broken');
  return Response.json({ choices: [{ message: { content } }] });
};
let Tasks;
let Transcript;
let Attention;
let Brain;
let db;
let busy;
let did;
let changes;
let title;

const same = (name, value) => record(`${title}: ${name}`, value);
const stored = agentId => structuredClone(db.tasks[agentId] ?? []);
const act = (what, task, more) => Tasks.move(what, { id: task.id, ...more });
const refusal = run => {
  try {
    return { answer: run() };
  } catch (error) {
    return { error: error.message };
  }
};
const step = (name, body = {}, agentId = 'nova') =>
  Transcript.append(agentId, { kind: 'tool-call', name, status: 'pending', ...body });
const begin = (text = 'Find a quiet hotel') => {
  Tasks.turnStart('nova', text);
  pass(MINUTE);
  return db.tasks.nova.at(-1);
};
const work = task => Tasks.turnStart('nova', `${Tasks.marker(task)}\n\nGo`);

before(async () => {
  box.writeConfig({ boxes: false, ...WRITER_SETTINGS });
  box.writeDatabase({
    ...TEAM,
    tasks: {
      nova: [
        { id: 'tsk_1', name: 'Going', description: '', status: 'open', state: 'work', createdAt: 1 },
        {
          id: 'tsk_2',
          name: 'Choosing',
          description: '',
          status: 'open',
          state: 'next',
          sentAt: 1,
          picking: true,
          createdAt: 2,
        },
        { id: 'tsk_3', name: 'Waiting', description: 'Wait', status: 'open', state: 'next', createdAt: 3 },
        { id: 'tsk_4', name: 'Over', description: '', status: 'done', state: 'done', createdAt: 4 },
      ],
    },
  });
  startFakeClock(START);
  ({ db } = await import('../../backend/src/lib/store.ts'));
  Transcript = await import('../../backend/src/lib/transcript.ts');
  ({ Attention } = await import('../../backend/src/modules/approvals/index.ts'));
  Brain = await import('../../backend/src/modules/memory/index.ts');
  Tasks = await import('../../backend/src/modules/tasks/index.ts');
  Transcript.onStateChanged((agentId, families) => changes.push([agentId, families]));
});
after(stopFakeClock);
beforeEach(context => {
  title = context.name;
  busy = new Set();
  did = [];
  changes = [];
  writer.answer = () => 'A short name';
  writer.asked.length = 0;
});

test('after a restart', () => {
  const log =
    name =>
    (...given) =>
      did.push([name, ...given]);
  Tasks.wire({
    busy: agentId => busy.has(agentId),
    stop: log('stop'),
    start: log('start'),
    say: log('say'),
    answer: log('answer'),
  });
  same('stored', stored('nova'));
  pass(6000);
  same('started', did);
  same('stored later', stored('nova'));
  db.tasks = {};
});

test('texts', () => {
  const texts = [
    '',
    '  [voice] [Task a [b] c]  Find **this**\nand that',
    '> Nova: hello\n> more\nMy answer\n\nAttached files:\n/a/b',
    'Look here\n(Pointing at button)',
    `${'word '.repeat(20)}`,
    'x'.repeat(90),
    '# A `title`   here',
  ];
  for (const text of texts) same(text.slice(0, 30), [Tasks.clean(text), Tasks.titleFrom(text)]);
  const endings = [
    undefined,
    'Done.',
    'I found two. Which one do you want?',
    'It is ready.\n\nShall I send it?',
    'It is ready. Anything else?',
    'Want me to look for more?',
    'Do you want the red or the blue one?',
    'All fine?\n\nYes.',
    '**Is it okay to pay £5?**',
  ];
  for (const text of endings) same(`asks ${text}`, Tasks.question(text));
});

test('a long turn becomes a task', async () => {
  Tasks.turnStart('nova', '[Brok] Message from your fellow Bot “Atlas”: hi');
  Tasks.turnStart('nova', 'A second turn is ignored');
  step('webSearch', { summary: 'hotels' });
  step('webSearch', { summary: '' });
  step('runCommand', { summary: 'tests', detail: { cmd: 'npm test' } });
  step('notifyUser');
  const file = path.join(box.folder, 'report.pdf');
  fs.writeFileSync(file, 'x');
  step('writeFile', { status: 'completed', detail: { file } });
  step('writeFile', { status: 'completed', detail: { file: path.join(box.folder, 'gone.pdf') } });
  step('writeFile', { status: 'completed', detail: { file: path.join(box.folder, 'code.mjs') } });
  step('sendFile', { status: 'completed', summary: file });
  same('not yet', stored('nova'));
  pass(MINUTE);
  same('now', stored('nova'));
  same('told', (pass(200), changes));
  step('readFile', { summary: 'notes' });
  same('board', Tasks.board());
  Tasks.turnEnd('nova', true, 'Two hotels are quiet.');
  same('done', stored('nova'));
  Tasks.turnStart('nova', `Find ${'a hotel near the sea '.repeat(10)}`);
  pass(MINUTE);
  await settle(80);
  same('a short name', stored('nova').at(-1).name);
  same('how it is named', writer.asked);
  Tasks.turnEnd('nova', true, 'Done.');
  db.tasks = {};
});

test('how a turn can end', () => {
  const ends = {
    'with a question': [true, 'Two are left. Which one do you want?'],
    'with a failure': [false, 'x'],
    'without words': [true, ''],
  };
  for (const [name, [ok, said]] of Object.entries(ends)) {
    begin();
    Tasks.turnEnd('nova', ok, said);
    same(name, stored('nova').at(-1));
  }
  begin();
  Tasks.stopping('nova');
  Tasks.turnEnd('nova', true, 'x');
  same('stopped by the user', stored('nova').at(-1));
  Tasks.stopping('atlas');
  Tasks.turnEnd('atlas', true, 'x');
  assert.equal(db.tasks.atlas?.length ?? 0, 0);
  Tasks.turnStart('nova', 'Quick');
  Tasks.turnEnd('nova', true, 'Quick answer');
  pass(2 * MINUTE);
  assert.equal(db.tasks.nova.length, 4);
  same('board', Tasks.board());
  const failed = db.tasks.nova[1];
  Tasks.turnStart('nova', '[Brok system] Your last attempt failed');
  same('tried again', failed);
  Tasks.turnEnd('nova', true, 'It worked.');
  Tasks.turnStart('nova', '[Brok system] Something else');
  Tasks.turnStart('nova', '[Brok reflection] Think');
  pass(2 * MINUTE);
  assert.equal(db.tasks.nova.length, 4);
  db.tasks = {};
});

test('plans', () => {
  Tasks.planTool('nova', 'TodoWrite', { todos: [{ content: 'Nothing runs' }] });
  Tasks.turnStart('nova', 'Plan a trip');
  Tasks.planTool('nova', 'TodoWrite', {
    todos: [
      { content: 'Look', activeForm: 'Looking around', status: 'completed' },
      { content: 'Book', activeForm: 'Booking it', status: 'in_progress' },
      { content: 'Tell' },
    ],
  });
  pass(MINUTE);
  same('todos', stored('nova'));
  same('board', Tasks.board().tasks[0].step);
  Tasks.planTool('nova', 'TodoWrite', { todos: [{ content: 'Look', status: 'completed' }] });
  Tasks.planTool('nova', 'TaskCreate', { subject: 'Pack', activeForm: 'Packing' });
  Tasks.planTool('nova', 'TaskCreate', { subject: 'Go' });
  Tasks.planTool('nova', 'TaskUpdate', { taskId: 1, status: 'in_progress' });
  same('created', stored('nova')[0].plan);
  Tasks.planTool('nova', 'TaskUpdate', { taskId: '2', status: 'deleted' });
  Tasks.planTool('nova', 'TaskUpdate', { taskId: '1', status: 'odd' });
  Tasks.planTool('nova', 'TaskCreate', {});
  Tasks.planTool('nova', 'TaskList');
  same('deleted', stored('nova')[0].plan);
  const [task] = db.tasks.nova;
  same('steps', Tasks.stepsFrom(task, ['Look', { text: 'Book' }, 'Tell'], 2));
  same('steps without a number', Tasks.stepsFrom(task, ['A', 'B']));
  same('only a number', Tasks.stepsFrom(task, undefined, 2));
  same('nothing', Tasks.stepsFrom({}, undefined, 2) ?? 'none');
  Tasks.turnEnd('nova', true, 'Done.');
  db.tasks = {};
});

test('work handed to a Bot', async () => {
  for (const [agentId, text] of [
    ['nova', ' '],
    ['gone', 'x'],
    ['room', 'x'],
  ])
    same(
      `refused ${agentId}`,
      refusal(() => Tasks.hand(agentId, text)),
    );
  busy.add('nova');
  Tasks.hand('nova', 'First thing');
  pass(10);
  Tasks.hand('nova', 'Second thing');
  same('waiting', stored('nova'));
  same('board while busy', Tasks.board());
  busy.clear();
  Tasks.turnStart('nova', 'Something short');
  Tasks.turnEnd('nova', true, 'ok');
  pass(400);
  same('the first starts', did);
  work(db.tasks.nova[0]);
  same('board while the first runs', Tasks.board());
  same('running', stored('nova'));
  Tasks.turnEnd('nova', true, 'First is done.');
  pass(400);
  same('then the second', did.at(-1));
  db.tasks = {};
});

test('Brok chooses who does it', async () => {
  writer.answer = ({ system }) => (system.includes('which helper') ? 'nova' : 'A name');
  Tasks.hand('brok', 'Read the news');
  same('choosing', Tasks.board().tasks);
  await settle(80);
  same('chosen', [db.tasks, did]);
  same('what is asked', writer.asked);
  writer.answer = () => null;
  Tasks.hand('brok', 'Something odd');
  await settle(80);
  same('nobody fits', db.tasks.brok);
  writer.answer = () => 'nova';
  const { id } = Tasks.hand('brok', 'Taken away');
  Tasks.move('remove', { id });
  await settle(80);
  assert.ok(!JSON.stringify(db.tasks).includes('Taken away'));
  db.tasks = {};
});

test('moving a task', () => {
  same(
    'unknown move',
    refusal(() => Tasks.move('toString', { id: 'x' })),
  );
  same(
    'unknown task',
    refusal(() => Tasks.move('hold', {})),
  );
  busy.add('nova');
  const [one, two] = ['One', 'Two'].map(text => {
    pass(10);
    const { id } = Tasks.hand('nova', text);
    return db.tasks.nova.find(task => task.id === id);
  });
  same('do two first', act('first', two));
  same('two is first', stored('nova'));
  busy.clear();
  same('carry on', act('carry', two));
  same('started', did);
  work(two);
  same('do one now', act('first', one));
  same('two is told to stop', did.at(-1));
  Tasks.turnEnd('nova', true, 'x');
  same('after the swap', stored('nova'));
  pass(400);
  same('one starts', did.at(-1));
  work(one);
  same('do one first while it runs', act('first', one));
  same('hold', act('hold', one));
  Tasks.turnEnd('nova', true, 'x');
  same('held', one);
  same('hold two', [act('hold', two), two.state]);
  same('board', Tasks.board().tasks);
  same('finish', act('finish', two));
  same('finished', two);
  same('undo', [act('undo', two), two]);
  same('undo again', act('undo', two));
  act('finish', two);
  same('reopen', [act('reopen', two), two]);
  same('board after that', Tasks.board().tasks);
  same('remove', act('remove', one));
  assert.equal(db.tasks.nova.length, 1);
  pass(1000);
  db.tasks = {};
});

test('telling a Bot more', () => {
  const task = begin();
  same(
    'nothing',
    refusal(() => act('tell', task, { text: ' ' })),
  );
  same('while it runs', act('tell', task, { text: 'Near the sea' }));
  Attention.addPending({ id: 'q1', botId: 'nova', kind: 'question' });
  act('tell', task, { text: 'The blue one' });
  same('said and answered', did);
  Attention.removePending('q1');
  Tasks.turnEnd('nova', true, 'Done.');
  same('when it is done', act('tell', task, { text: 'Also a cheap one' }));
  same('it carries on', did.at(-1));
  same('stored', task);
  busy.add('nova');
  same('when the Bot is busy', act('tell', task, { text: 'And more' }));
  same('it waits', task);
  pass(1000);
  db.tasks = {};
});

test('what needs the user', () => {
  Tasks.turnStart('nova', 'Ask me');
  Transcript.append('nova', {
    id: 'q1',
    kind: 'send-message',
    message: {
      type: 'widget',
      widget: { prompt: 'Which?', options: [{ label: 'A', description: 'first' }, { label: 'B' }] },
    },
  });
  Transcript.append('nova', {
    id: 'q2',
    kind: 'send-message',
    message: { type: 'widget', widget: { multiSelect: true } },
  });
  const kinds = [
    { id: 'q1', kind: 'question' },
    { id: 'q2', kind: 'question', summary: 'Some?' },
    { id: 'a1', kind: 'approval', said: 'May I?', summary: 'x' },
    { id: 'a2', kind: 'approval' },
    { id: 'f1', kind: 'form', summary: 'Your address' },
    { id: 's1', kind: 'secret' },
    { id: 'm1', kind: 'memory' },
  ];
  for (const pending of kinds) {
    Attention.addPending({ botId: 'nova', ...pending });
    same(`${pending.id} in a turn`, Tasks.board());
    Attention.removePending(pending.id);
  }
  same('a hand off', Tasks.board({ takeover: id => (id === 'nova' ? {} : null) }));
  Tasks.turnEnd('nova', true, 'Done.');
  for (const pending of kinds) Attention.addPending({ botId: 'atlas', ...pending });
  Attention.addPending({ botId: 'gone', kind: 'approval' });
  same('outside a turn', Tasks.board());
  Attention.clearPendingFor('atlas');
  Attention.clearPendingFor('gone');
  db.tasks = {};
});

test('routines that run', () => {
  const routine = (id, agentId, status = 'running') => ({
    id,
    agentId,
    name: `Routine ${id}`,
    runs: [
      { status: 'done', startedAt: 1 },
      { status, startedAt: Date.now() },
    ],
  });
  const routines = [
    routine('r1', 'nova'),
    routine('r2', 'atlas'),
    routine('r3', 'nova', 'done'),
    routine('r4', 'gone'),
  ];
  busy.add('nova');
  for (const [name, summary] of [
    ['webSearch', 'a'],
    ['webSearch', 'b'],
    ['notifyUser', 'c'],
    ['readFile', 'd'],
  ])
    Brain.step('nova', name, summary);
  Brain.step('atlas', 'readFile', 'x');
  same('board', Tasks.board({ routines }).tasks);
  Attention.addPending({ id: 'a1', botId: 'nova', kind: 'approval' });
  same('it needs the user', Tasks.board({ routines }));
  Attention.removePending('a1');
});

test('tasks a Bot keeps itself', () => {
  same(
    'without a name',
    refusal(() => Tasks.upsert('nova', {})),
  );
  same(
    'unknown',
    refusal(() => Tasks.upsert('nova', { id: 'tsk_no' })),
  );
  const made = Tasks.upsert('nova', { name: 'n'.repeat(130), description: 'd'.repeat(700) }, true);
  same('made', made);
  const noted = Tasks.upsert('nova', { id: made.id, note: 'Look', steps: ['A', 'B'], step: 2, name: 'Own' });
  same('noted', noted);
  const wires = agentId => {
    const { tasks, automationTasks } = Tasks.wireList(agentId);
    return JSON.parse(
      JSON.stringify([tasks, automationTasks], (key, value) =>
        typeof value === 'bigint' ? `${value}n` : value,
      ),
    );
  };
  db.routines = {
    r1: { id: 'r1', agentId: 'nova', name: 'Daily', isEnabled: true, createdAt: 5, runs: [] },
    r2: {
      id: 'r2',
      agentId: 'nova',
      name: 'Weekly',
      isEnabled: true,
      triggerDescription: 'Weekly',
      runs: [{ startedAt: 7 }],
    },
    r3: { id: 'r3', agentId: 'nova', name: 'Off', isEnabled: false },
  };
  same('as the window gets it', wires('nova'));
  Tasks.setPinned('nova', made.id, true);
  same('pinned', wires('nova')[0]);
  Tasks.setPinned('nova', made.id, false);
  Tasks.markRead('nova', made.id);
  same('read', made);
  same('summary', Tasks.summary('nova'));
  Tasks.markDone('nova', made.id);
  same('done', made);
  assert.equal(Tasks.wireList('nova').tasks.length, 1);
  assert.equal(Tasks.wireList('nova', false).tasks.length, 0);
  same('open again', Tasks.upsert('nova', { id: made.id, status: 'open' }));
  Tasks.upsert('nova', { id: made.id, status: 'done' });
  pass(4 * DAY);
  assert.equal(Tasks.wireList('nova').tasks.length, 0);
  pass(27 * DAY);
  Tasks.upsert('nova', { name: 'New' });
  assert.deepEqual(
    db.tasks.nova.map(({ name }) => name),
    ['New'],
  );
  db.tasks = {};
});

test('a task a Bot makes in the middle of a turn', () => {
  Tasks.turnStart('nova', 'Do something long');
  const made = Tasks.upsert('nova', { name: 'Mine' }, true);
  same('it is the job itself', made);
  same('the next is a new one', Tasks.upsert('nova', { name: 'Other' }, true));
  Tasks.turnEnd('nova', true, 'Part one is done.');
  same('it stays open', made);
  Tasks.refused('nova', Tasks.marker(made), 'paused');
  same('refused while paused', made);
  Tasks.refused('nova', Tasks.marker(made), 'day');
  same('refused by a limit', made.why);
  same('words from the page', Tasks.fromMessage('nova', '**New** "job"\nwith more'));
  same('words about a task', Tasks.fromMessage('nova', 'More', made.id));
  same('words about a lost task', Tasks.fromMessage('nova', 'More', 'tsk_lost'));
  same('stored', stored('nova'));
  assert.equal(Tasks.adopt('nova'), null);
  assert.equal(Tasks.promote('nova'), null);
});
