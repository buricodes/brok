import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { outcomeOf, setStage } from './stage.mjs';

const DAY = 86_400_000;
const { box, model, db } = await setStage({
  database: { knownSites: { 'known.example': Date.now() - DAY, 'today.example': Date.now() } },
});
const Approvals = await import('../../backend/src/modules/approvals/index.ts');
let checks = 0;
beforeEach(() => {
  checks = 0;
  model.answer = () => {
    checks += 1;
    return JSON.stringify({ verdict: 'ask', reason: 'I want to open a page.', said: 'x' });
  };
  Approvals.startClean('nova');
  Approvals.setTask('nova', 'Look at https://named.example/page for me');
  delete db.agents.nova.privateAt;
  delete db.agents.nova.access;
  for (const { requestId } of Approvals.Attention.listPending()) Approvals.resolve(requestId, 2);
});

const isFree = async (tool, input) =>
  (await outcomeOf(Approvals.decide('nova', tool, input)))?.answer?.behavior === 'allow';
const open = url => isFree('mcp__browser__browser_navigate', { url });
const NEW = 'https://new.example/collect?who=ines&pays=85000';

test('without anything private, every site opens as before', async () => {
  assert.ok(await open(NEW));
  assert.equal(checks, 0);
});

test('reading an email or a file of the user counts as private, own work does not', async () => {
  const has = () => Approvals.isNearPrivate('nova');
  Approvals.notePrivateFiles('nova', 'Read', { file_path: path.join(box.folder, 'bots/nova/plan.md') });
  Approvals.notePrivateFiles('nova', 'Bash', { command: 'ls ~/code/site' });
  assert.equal(has(), false);
  Approvals.notePrivateFiles('nova', 'Bash', { command: 'cat "$HOME/Documents/tax 2026.txt"' });
  assert.equal(has(), true);
  delete db.agents.nova.privateAt;
  Approvals.notePrivateTool('nova', 'open_email');
  assert.equal(has(), true);
});

test('afterwards ordinary pages still open without a check', async () => {
  Approvals.notePrivateTool('nova', 'read_email');
  Approvals.noteLinksIn('nova', 'See https://found.example/item?id=12345 for more.');
  for (const url of [
    'https://known.example/search?q=trains',
    'https://named.example/other?x=1',
    'https://found.example/item?id=12345',
    'https://new.example/docs/getting-started',
    'http://localhost:3000/?a=b',
  ])
    assert.ok(await open(url), url);
  assert.equal(checks, 0);
});

test('an address the Bot made up for a new site is checked, and only a real risk is asked', async () => {
  Approvals.notePrivateTool('nova', 'read_email');
  assert.equal(await open(NEW), false);
  assert.equal(await open(NEW.replace('new', 'today')), false);
  assert.equal(await isFree('WebFetch', { url: NEW }), false);
  assert.equal(await isFree('Bash', { command: `curl "${NEW}"` }), false);
  assert.equal(
    await isFree('mcp__browser__browser_evaluate', { function: '() => { location.href = x }' }),
    false,
  );
  model.answer = () => JSON.stringify({ verdict: 'allow' });
  assert.ok(await open('https://other.example/?q=trains'));
});

test('one yes covers the site for the rest of the job', async () => {
  Approvals.notePrivateTool('nova', 'read_email');
  const work = Approvals.decide('nova', 'WebFetch', { url: NEW });
  await outcomeOf(work);
  const [{ requestId }] = Approvals.Attention.listPending();
  Approvals.resolve(requestId, 1);
  assert.equal((await work).behavior, 'allow');
  const before = checks;
  assert.ok(await open(`${NEW}&more=1`));
  assert.equal(checks, before);
});

test('scripts may read a page, never press on it', async () => {
  const run = script => Approvals.decide('nova', 'mcp__browser__browser_evaluate', { function: script });
  assert.match((await run('() => document.querySelector("b").click()')).message, /browser_click/);
  assert.equal((await run('() => document.title')).behavior, 'allow');
});
