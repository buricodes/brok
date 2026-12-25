import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { useRecording } from '../helpers/recording.mjs';
import { actionCases, orderCases } from './action-cases.mjs';
import { secretCases } from './secret-cases.mjs';
import { outcomeOf, setStage } from './stage.mjs';

const { box, model, db, Transcript, BotComputer, steady } = await setStage();
const Approvals = await import('../../backend/src/modules/approvals/index.ts');
const { Attention } = Approvals;
const Signins = await import('../../backend/src/modules/logins/index.ts');
const record = useRecording(path.join(import.meta.dirname, 'decide-recorded.json'), steady);
const own = path.join(box.folder, 'bots/nova');
const places = {
  data: box.folder,
  library: path.join(process.env.HOME, 'Brok/library'),
  ownBox: BotComputer.shellPrefix('nova'),
  otherBox: BotComputer.shellPrefix('scone'),
};
const ACTIONS = actionCases(places);
const ORDER = orderCases(places);
const SECRETS = secretCases(box.folder);
const REVIEW = { isEnabled: true, allowInstructions: [], blockInstructions: [], approvalMode: 1 };
const MODES = {
  'review says fine': { mode: 1, says: 'allow' },
  'review says ask': { mode: 1, says: 'ask' },
  'review is broken': { mode: 1, says: null },
  'read only': { mode: 2, says: 'allow' },
  'run everything': { mode: 3, says: 'ask' },
  'no review': { mode: 2, isEnabled: false, says: 'ask' },
  'Bot may do all, read only': { mode: 2, access: 'full', says: 'ask' },
  'Bot must ask, run everything': { mode: 3, access: 'ask', says: 'allow' },
  'Bot is reviewed, run everything': { mode: 3, access: 'auto', says: 'allow' },
};
const RULE = { bots: [], does: 'do it', words: '', from: 'request', at: 1, uses: 0, lastAt: 0 };
const rule = (id, level, m, more = {}) => ({ ...RULE, id, level, m, ...more });

fs.writeFileSync(path.join(box.folder, 'config.json'), '{}');
fs.mkdirSync(path.join(box.folder, 'meetings'));
fs.writeFileSync(path.join(box.folder, 'meetings/one.json'), '{}');
fs.writeFileSync(path.join(own, 'notes.txt'), 'notes');
fs.symlinkSync(path.join(box.folder, 'config.json'), path.join(own, 'harmless.txt'));
fs.symlinkSync(path.join(box.folder, 'meetings'), path.join(own, 'friends'));
fs.symlinkSync(path.join(own, 'notes.txt'), path.join(own, 'shortcut.txt'));

const cardOf = id =>
  db.transcripts.nova.find(row => row.body.message.approval?.requestId === id).body.message.approval;
const setMode = ({ mode, isEnabled = true, access, says }) => {
  db.settings.autoReview = { ...REVIEW, isEnabled, approvalMode: mode };
  db.agents.nova.access = access;
  model.answer = () =>
    says && JSON.stringify({ verdict: says, reason: 'I want to.', said: 'Nova wants to.' });
};

async function decide({ tool, input }, app = null) {
  const work = Approvals.decide('nova', tool, input, app);
  const ended = await outcomeOf(work);
  if (ended?.answer?.behavior === 'allow') assert.equal(ended.answer.updatedInput, input);
  if (ended) return ended.error || (ended.answer.behavior === 'allow' ? 'allow' : ended.answer.message);
  const [open] = Attention.listPending();
  assert.ok(open, 'an open request');
  Approvals.resolve(open.requestId, 2);
  const { behavior, message } = await work;
  assert.equal(behavior, 'deny');
  assert.match(message, /^The user denied this action/);
  return { asks: open, card: cardOf(open.requestId) };
}
async function inEveryMode(action, app) {
  const modes = {};
  for (const [name, mode] of Object.entries(MODES)) {
    setMode(mode);
    const said = await decide(action, app);
    const short = typeof said === 'string' ? said : 'asks';
    (modes[short] ??= []).push(name);
  }
  const answers = Object.keys(modes);
  return answers.length === 1 ? { always: answers[0] } : modes;
}

beforeEach(() => {
  for (const key of Object.keys(db.settings)) if (key !== 'mainAgentId') delete db.settings[key];
  db.settings.blockedSites = [{ host: 'bad.example', at: 1, by: 'x' }];
  db.transcripts.nova = [];
  delete db.agents.nova.access;
  model.asked.length = 0;
  setMode({ mode: 1, says: 'allow' });
});

test('a connected app may not open a site the user blocked', async () => {
  const app = { name: 'Reader', does: 'Open a page', known: true, reads: true, rule: 'always' };
  const open = input => Approvals.decide('nova', 'mcp__reader__open', input, app);
  assert.equal((await open({ page: { where: 'https://www.bad.example/a' } })).behavior, 'deny');
  assert.equal((await open({ page: { where: 'https://good.example/a' } })).behavior, 'allow');
  assert.equal((await open({ note: 'Seen on https://bad.example today' })).behavior, 'allow');
});

test('what counts as a secret', () => {
  for (const [name, { tool, input }] of Object.entries(SECRETS))
    record(`secret: ${name}`, Approvals.touchesSecret('nova', tool, input));
});

test('a secret is refused in every mode, whatever the Bot may do', async () => {
  for (const [name, action] of Object.entries(SECRETS)) {
    if (!action.input || !Approvals.touchesSecret('nova', action.tool, action.input)) continue;
    const { always } = await inEveryMode(action);
    assert.match(always, /^That touches saved passwords/, name);
  }
  assert.equal(model.asked.length, 0);
});

test('every action in every mode', async () => {
  for (const [name, action] of Object.entries(ACTIONS)) record(name, await inEveryMode(action));
});

test('the first check that refuses is the one that answers', async () => {
  db.settings.botRules = [
    rule('push', 'free', { cmds: [['git', 'push']] }),
    rule('never', 'never', { cmds: [['cat']] }),
  ];
  for (const [name, action] of Object.entries(ORDER)) record(`order: ${name}`, await inEveryMode(action));
});

test('while Brok types a login the browser and commands wait, reading files does not', async () => {
  Signins.borrow('nova', true);
  for (const name of ['a click in its browser', 'listing files', 'reading a file', 'a blocked page'])
    record(`typing: ${name}`, await inEveryMode(ACTIONS[name]));
  record('typing: secrets', await inEveryMode({ tool: 'Bash', input: { command: 'cat team.key' } }));
  Signins.borrow('nova', false);
});

test('a rule is stricter than the access of a Bot, and never goes above its mode', async () => {
  const push = { tool: 'Bash', input: { command: 'git push origin feature' } };
  for (const level of ['free', 'ask', 'never']) {
    db.settings.botRules = [rule('one', level, { cmds: [['git', 'push']] })];
    record(`rule: ${level}`, await inEveryMode(push));
    db.settings.botRules = [rule('one', level, { tool: 'Read' })];
    record(`rule on reading: ${level}`, await inEveryMode(ACTIONS['reading a file']));
  }
  db.settings.botRules = [
    rule('one', 'free', { cmds: [['git', 'push']] }),
    rule('two', 'ask', { cmds: [['git', 'push']] }),
  ];
  record('rule: the stricter of two', await inEveryMode(push));
  db.settings.botRules = [rule('one', 'never', { cmds: [['git', 'push']] }, { bots: ['scone'] })];
  record('rule: about another Bot', await inEveryMode(push));
});

test('old choices to always allow', async () => {
  db.settings.alwaysAllow = ['Bash:git', 'mcp__shop__order', 'Bash:rm'];
  for (const command of ['git push', 'git push && ls', 'git push && make', 'rm a', 'git push > a'])
    record(`old: ${command}`, await inEveryMode({ tool: 'Bash', input: { command } }));
  record('old: a tool', await inEveryMode(ACTIONS['a tool of another server']));
  record('old: another tool', await inEveryMode({ tool: 'mcp__shop__pay', input: {} }));
});

test('actions in connected apps', async () => {
  const app = more => ({ name: 'Notion', does: 'change a page', reads: false, rule: 'ask', ...more });
  const change = { tool: 'mcp__notion__change', input: { pageId: 'p1', new_text: { a: 1 } } };
  const secret = { tool: 'mcp__notion__change', input: { text: 'team.key' } };
  const blocked = { tool: 'mcp__notion__change', input: { url: 'https://bad.example' } };
  for (const reads of [true, false])
    for (const how of ['always', 'ask']) {
      const said = `app: ${reads ? 'reads' : 'changes'}, ${how}`;
      record(said, await inEveryMode(change, app({ reads, rule: how })));
    }
  record('app: a secret', await inEveryMode(secret, app({ rule: 'always' })));
  record('app: a secret in a known app', await inEveryMode(secret, app({ rule: 'always', known: true })));
  record('app: a blocked site', await inEveryMode(blocked, app({ rule: 'always' })));
  setMode({ mode: 1, says: 'ask' });
  record('app: the card', await decide(change, app()));
  record('app: the card with a choice', await decide(change, app({ set: () => {} })));
});

test('the cards the user sees', async () => {
  setMode({ mode: 1, says: 'ask' });
  for (const name of [
    'a tool of another server',
    'an unknown tool',
    'a git push',
    'deleting files',
    'writing anywhere else',
    'editing anywhere else',
  ])
    record(`card: ${name}`, await decide(ACTIONS[name]));
  setMode({ mode: 1, access: 'ask', says: 'allow' });
  record('card: a Bot that must ask', await decide(ACTIONS['a git push']));
  db.settings.botRules = [rule('one', 'ask', { cmds: [['git', 'push']] })];
  record('card: a rule that says ask', await decide(ACTIONS['a git push']));
});

test('what the reviewer is asked', async () => {
  Approvals.setTask('nova', 'Tidy the shop');
  await decide(ACTIONS['deleting files']);
  Approvals.setTask('nova', '');
  db.transcripts.nova = [];
  Transcript.append('nova', { kind: 'message', role: 'user', content: 'Clean the desk' });
  await decide(ACTIONS['a tool of another server']);
  record(
    'the questions',
    model.asked.map(({ question }) => question.messages),
  );
});
