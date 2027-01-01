import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { act, finish, useFakeClaudeApi } from '../helpers/fake-claude-api.mjs';
import { fakeHands } from '../helpers/fake-hands.mjs';
import { startFakeNotch } from '../helpers/fake-notch.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';

const NOTCH_PORT = 9421;
const sandbox = useSandbox({ BROK_NOTCH_URL: `http://127.0.0.1:${NOTCH_PORT}` });
sandbox.writeConfig({ boxes: false, apiProvider: 'anthropic', apiModel: 'claude-haiku-5-5' });
fs.writeFileSync(process.env.BROK_KEYS_FILE, JSON.stringify({ 'Brok Settings/apiKey': 'made-up-key' }));
sandbox.writeDatabase({
  agents: { brok: { id: 'brok', name: 'Brok', kind: 1, access: 'full' } },
  settings: { mainAgentId: 'brok' },
  transcripts: { brok: [] },
});
const api = useFakeClaudeApi();
const Mac = await import('../../backend/src/modules/mac/index.ts');
const { Attention, resolve } = await import('../../backend/src/modules/approvals/index.ts');
const useMac = () => Mac.TOOLS.find(tool => tool.name === 'use_mac').run('brok', { goal: 'Save the plan' });

const home = fs.realpathSync(os.homedir());
const folder = path.join(home, 'Projects/garden');
const plan = path.join(folder, 'PLAN.md');
const words = text => ({ role: 'StaticText', text });
const planPage = (...more) => ({
  title: 'Plan',
  url: 'https://plan.example/',
  loaded: true,
  root: {
    role: 'WebArea',
    kids: [
      { role: 'Heading', level: 1, kids: [words('The plan')] },
      { role: 'Group', kids: [words('Start small.')] },
      ...more,
    ],
  },
});
let notch;
let hands;
const save = (to, more = {}) => ({ kind: 'save', to, ...more });
const told = () => JSON.stringify(api.asked.at(-1).messages.at(-1));
const typed = () =>
  hands.asked.filter(([op, { kind }]) => op === 'act' && kind === 'type').map(([, step]) => step);

async function run(steps, answer) {
  api.script.push(act('Saving', ...steps), finish('Saved.'));
  const questions = [];
  let isOver = false;
  const working = useMac().finally(() => (isOver = true));
  while (!isOver) {
    const next = Attention.listPending().find(({ id }) => !questions.some(one => one.id === id));
    if (next) {
      questions.push(next);
      resolve(next.id, answer);
    }
    await new Promise(done => setTimeout(done, 10));
  }
  return { report: await working, asked: questions.map(({ summary }) => summary) };
}

before(async () => {
  notch = await startFakeNotch(NOTCH_PORT, sandbox.folder);
  notch.answers['/hands'] = given => hands.answer(given);
});
beforeEach(() => {
  hands = fakeHands();
  hands.instead.page = () => planPage();
  api.reset();
  fs.rmSync(path.join(home, 'Projects'), { recursive: true, force: true });
  fs.mkdirSync(folder, { recursive: true });
});
after(() => notch.stop());

test('a page is saved in one step, without a question, and the answer says what is in it', async () => {
  const { report, asked } = await run([save('~/Projects/garden/PLAN.md')]);
  assert.equal(fs.readFileSync(plan, 'utf8'), '# The plan\n\nStart small.\n');
  assert.deepEqual(asked, []);
  assert.match(told(), /read back and complete/);
  assert.match(told(), /3 lines, 5 words, 1 heading/);
  assert.match(told(), /No closed sections were left/);
  assert.ok(report.includes(plan));
  assert.equal(hands.asked.filter(([op]) => op === 'act').length, 0);
});

test('a page that is still loading is read again until it is still', async () => {
  let looks = 0;
  hands.instead.page = () => {
    looks++;
    if (looks < 3) return { ...planPage(), loaded: false };
    return planPage({ role: 'Group', kids: [words('Then grow.')] });
  };
  await run([save(plan)]);
  assert.match(fs.readFileSync(plan, 'utf8'), /Then grow\.\n$/);
});

test('closed sections are named, and an empty page is not saved', async () => {
  hands.instead.page = () => planPage({ role: 'Button', title: 'Show scores', open: false });
  await run([save(plan)]);
  assert.match(told(), /Closed on the page[^.]*“Show scores”/);
  hands.instead.page = () => ({ title: 'Empty', loaded: true, root: { role: 'WebArea' } });
  const empty = path.join(folder, 'empty.md');
  hands.asked.length = 0;
  api.reset();
  await run([save(empty)]);
  assert.equal(fs.existsSync(empty), false);
  assert.match(told(), /No text could be read/);
});

test('a file of the user is replaced only after a yes, also with Run everything on', async () => {
  fs.writeFileSync(plan, 'my own words');
  const no = await run([save(plan)], 2);
  assert.match(no.asked[0], /^I want to replace ~\/Projects\/garden\/PLAN\.md\.$/);
  assert.equal(fs.readFileSync(plan, 'utf8'), 'my own words');
  api.reset();
  await run([save(plan)], 1);
  assert.match(fs.readFileSync(plan, 'utf8'), /^# The plan/);
  assert.deepEqual(fs.readdirSync(folder), ['PLAN.md']);
});

test('its own file from the same job is replaced without a question', async () => {
  const { asked } = await run([save(plan), save(plan, { text: '# Mine' })]);
  assert.deepEqual(asked, []);
  assert.equal(fs.readFileSync(plan, 'utf8'), '# Mine\n');
});

test('files that other AI tools read as instructions are asked about', async () => {
  const { asked } = await run([save(path.join(folder, 'CLAUDE.md'))], 2);
  assert.match(asked[0], /read as instructions/);
  assert.deepEqual(fs.readdirSync(folder), []);
});

test('private places, other kinds of files and ways around them are refused', async () => {
  fs.mkdirSync(path.join(home, '.ssh'), { recursive: true });
  fs.symlinkSync(path.join(home, '.ssh'), path.join(folder, 'notes'));
  fs.symlinkSync(path.join(home, '.zshrc'), path.join(folder, 'link.md'));
  const places = [
    '~/.ssh/notes.md',
    '~/Library/LaunchAgents/plan.txt',
    '/etc/plan.md',
    '~/../plan.md',
    `${folder}/../../.config/plan.md`,
    `${folder}/notes/plan.md`,
    `${folder}/link.md`,
    `${folder}/run.sh`,
    `${folder}/`,
    'plan.md',
    '',
  ];
  for (const to of places) {
    api.reset();
    const { asked } = await run([save(to, { text: 'x' })]);
    assert.match(told(), /failed: /, to);
    assert.deepEqual(asked, [], to);
  }
  assert.deepEqual(fs.readdirSync(path.join(home, '.ssh')), []);
  assert.equal(fs.existsSync(path.join(home, '.zshrc')), false);
});

test('own words are saved as Markdown, a web page or plain text', async () => {
  const text = '# Hello\n\nSee [this](https://a.example/).';
  await run(['a.md', 'a.html', 'a.txt'].map(name => save(path.join(folder, name), { text })));
  const read = name => fs.readFileSync(path.join(folder, name), 'utf8');
  assert.equal(read('a.md'), `${text}\n`);
  assert.match(read('a.html'), /<h1>Hello<\/h1><p>See <a href="https:\/\/a\.example\/">this<\/a>\.<\/p>/);
  assert.equal(read('a.txt'), 'Hello\n\nSee this (https://a.example/).\n');
});

test('a copied page goes into another app as formatted text', async () => {
  await run([{ kind: 'copy' }, { kind: 'type', n: 2, copied: true }]);
  const [step] = typed();
  assert.equal(step.text, 'The plan\n\nStart small.');
  assert.equal(step.html, '<h1>The plan</h1><p>Start small.</p>');
  api.reset();
  await run([{ kind: 'type', n: 2, copied: true }]);
  assert.match(told(), /Nothing is copied yet/);
});
