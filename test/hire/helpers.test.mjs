import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { chatRow } from '../helpers/sandbox.mjs';

const THINKER = path.join(path.dirname(fileURLToPath(import.meta.url)), '../helpers/fake-thinker.mjs');
const BAKERY =
  'I run a small bakery. I answer every order by email, chase supplier invoices, and never get round to posting anything.';
let brok;
const call = async (op, body) => {
  const response = await brok.post(`/brok/app/${op}`, body);
  return response.json();
};
const names = bots => bots.map(bot => bot.name);
const team = async () => names((await (await brok.get('/brok/app/state')).json()).agents);

before(async () => {
  const database = structuredClone(TEAM);
  database.agents = { brok: database.agents.brok };
  database.transcripts = {
    brok: Array.from({ length: 7 }, (_, i) =>
      chatRow(`row${i + 1}`, { kind: 'message', role: 'user', content: `What is meeting ${i} about?` }),
    ),
  };
  brok = await startBrok(9920, database, { BROK_CLAUDE: THINKER }, { setupDone: false });
});
after(() => brok.stop());

test('without a way to think, words in the text find the right Bots', async () => {
  const { bots } = await call('helpers-suggest', { text: BAKERY, think: false });
  assert.deepEqual(names(bots), ['Quill', 'Ledger', 'Crumb']);
  assert.deepEqual(
    bots.map(bot => bot.because),
    ['answer every order by email', 'chase supplier invoices', 'posting anything'],
  );
  assert.ok(bots.every(bot => !('instructions' in bot)));
});

test('picked topics count, removed ones do not, and there are never more than three', async () => {
  const picked = await call('helpers-suggest', { text: '', picked: ['patch'], think: false });
  assert.deepEqual(names(picked.bots), ['Patch']);
  const without = await call('helpers-suggest', { text: BAKERY, off: ['quill'], think: false });
  assert.deepEqual(names(without.bots), ['Ledger', 'Crumb']);
  const many = 'email, meetings, invoices, posts, code and research';
  assert.equal((await call('helpers-suggest', { text: many, think: false })).bots.length, 3);
});

test('ordinary words do not call a Bot', async () => {
  for (const text of ['I called my mother', 'the postman came', 'a female friend', 'I decode dreams'])
    assert.deepEqual((await call('helpers-suggest', { text, think: false })).bots, [], text);
});

test('the model can make a Bot, and its answer is cleaned', async () => {
  const { bots } = await call('helpers-suggest', {
    text: 'I answer every order by email and water forty plants',
  });
  assert.equal(bots.length, 2);
  const [quill, made] = bots;
  assert.equal(quill.id, 'quill');
  assert.equal(made.made, true);
  assert.equal(made.because, 'water forty plants');
  assert.doesNotMatch(made.name + made.purpose, /[<>—]/);
  assert.deepEqual(
    made.apps.map(app => app.icon),
    ['calendar'],
  );
  const { id } = await call('helpers-add', { id: made.id });
  assert.ok((await team()).includes(made.name));
  await call('ready-undo', { id });
  assert.ok(!(await team()).includes(made.name));
});

test('a vague text gets a question, a broken answer falls back to the words', async () => {
  const vague = await call('helpers-suggest', { text: 'something vague here' });
  assert.deepEqual(vague, { bots: [], ask: 'What did you do too often last week?' });
  const broken = await call('helpers-suggest', { text: 'broken email inbox' });
  assert.deepEqual(names(broken.bots), ['Quill']);
});

test('the team follows what was kept, and the first setup stays open', async () => {
  await call('helpers-keep', { ids: ['quill', 'crumb'], offered: ['quill', 'crumb'] });
  assert.deepEqual((await team()).sort(), ['Brok', 'Crumb', 'Quill']);
  assert.equal((await call('welcome')).fresh, true);
  await call('helpers-keep', { ids: ['crumb'], offered: ['quill', 'crumb'] });
  assert.deepEqual((await team()).sort(), ['Brok', 'Crumb']);
});

test('a Bot that needs email waits, the other one does its first job', async () => {
  await call('helpers-keep', { ids: ['quill', 'crumb'], offered: [] });
  const phases = async () =>
    Object.fromEntries(
      (await call('helpers-start', { ids: ['quill', 'crumb'] })).bots.map(bot => [bot.id, bot.phase]),
    );
  await phases();
  for (let tries = 0; tries < 60 && (await phases()).crumb !== 'done'; tries++)
    await new Promise(resolve => setTimeout(resolve, 100));
  assert.deepEqual(await phases(), { quill: 'mail', crumb: 'done' });
});

test('suggestions need proof, can be refused and can be switched off', async () => {
  const { list } = await call('helpers-lately');
  assert.deepEqual(names(list), ['Prep']);
  await call('helpers-no', { id: 'prep' });
  assert.deepEqual((await call('helpers-lately')).list, []);
  await call('helpers-ideas', { on: false });
  assert.equal((await call('helpers-lately')).off, true);
});

test('drafts and ideas are stored as they were shown', async () => {
  await new Promise(resolve => setTimeout(resolve, 150));
  const { helperDrafts, helperIdeas, settings } = JSON.parse(
    fs.readFileSync(path.join(process.env.BROK_DATA, 'brok-db.json'), 'utf8'),
  );
  assert.deepEqual(Object.keys(helperDrafts[0]), [
    'id',
    'made',
    'name',
    'purpose',
    'what',
    'first',
    'shape',
    'color',
    'apps',
    'instructions',
    'routines',
    'because',
  ]);
  assert.match(helperDrafts[0].id, /^made_[0-9a-f]{10}$/);
  assert.ok(helperIdeas.at > 0);
  assert.deepEqual(
    [helperIdeas.no, helperIdeas.list],
    [['prep'], [{ id: 'prep', title: 'You ask about meetings a lot', text: 'Prep would have it ready.' }]],
  );
  assert.equal(settings.noHelperIdeas, true);
});

test('nothing went wrong in the backend', () => assert.deepEqual(brok.problems, []));
