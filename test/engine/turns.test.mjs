import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { answers, notices, steps, talkTo, until } from '../helpers/talk.mjs';

const FAKE = path.join(path.dirname(fileURLToPath(import.meta.url)), '../helpers/fake-claude.mjs');
let brok;
let log;
let talk;

before(async () => {
  const database = structuredClone(TEAM);
  for (const name of ['lost', 'fresh', 'heavy', 'limit'])
    Object.assign(database.agents, { [name]: { id: name, name, kind: 1 } });
  database.agents.lost.sessionId = 'lost-1';
  database.transcripts.lost = [...TEAM.transcripts.brok];
  for (const name of ['fresh', 'heavy', 'limit']) database.transcripts[name] = [];
  brok = await startBrok(9890, database, {
    BROK_CLAUDE: FAKE,
    BROK_FRESH_TOKENS: '500000',
    BROK_AFTER_ANSWER_MS: '20',
    BROK_TIDY_MS: '200',
  });
  talk = talkTo(brok);
  log = process.env.FAKE_CLAUDE_LOG;
});
after(() => brok.stop());
beforeEach(() => fs.writeFileSync(log, ''));

const logged = () =>
  fs
    .readFileSync(log, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map(line => JSON.parse(line));
const starts = () => logged().filter(entry => entry.given?.includes('--input-format'));
const heard = () => logged().flatMap(entry => entry.heard ?? []);
test('an answer arrives whole and the session is kept for the next message', async () => {
  const rows = await talk.newRows('nova', () => talk.send('nova', 'scene:hello'));
  assert.deepEqual(answers(rows), ['Hello from Nova']);
  assert.ok(rows.every(row => !row.isStreaming));
  await talk.newRows('nova', () => talk.send('nova', 'scene:hello'));
  const [first, second] = starts();
  assert.ok(!first.given.includes('--resume'));
  assert.match(second.given[second.given.indexOf('--resume') + 1], /^session-/);
});

test('other people on the computer see no address, key or instructions in the list of programs', async () => {
  await talk.newRows('nova', () => talk.send('nova', 'scene:hello'));
  const { given, typed } = starts().at(-1);
  const { url } = JSON.parse(given[given.indexOf('--mcp-config') + 1]).mcpServers.brok;
  assert.ok(!typed.join(' ').includes(url));
  assert.doesNotMatch(typed.join(' '), /You are Nova/);
  await until(() => !fs.existsSync(typed[typed.indexOf('--mcp-config') + 1]), 'the file is gone');
});

test('Claude is started with the right rights', async () => {
  await talk.newRows('nova', () => talk.send('nova', 'scene:hello'));
  const { given } = starts()[0];
  const valueOf = name => given[given.indexOf(name) + 1];
  assert.equal(valueOf('--permission-mode'), 'manual');
  assert.equal(valueOf('--permission-prompt-tool'), 'mcp__brok__approve');
  assert.equal(valueOf('--allowedTools'), 'mcp__brok');
  assert.equal(valueOf('--model'), 'opus');
  assert.equal(valueOf('--fallback-model'), 'sonnet');
  assert.ok(JSON.parse(valueOf('--mcp-config')).mcpServers.brok.url.includes('9890'));
  const { deny } = JSON.parse(valueOf('--settings')).permissions;
  for (const secret of [
    'config.json',
    'keys.json',
    'logins.enc',
    'signins.enc',
    'google.enc',
    'apps.enc',
    'team.key',
  ])
    assert.ok(
      deny.some(rule => rule.startsWith('Read(') && rule.includes(secret)),
      secret,
    );
  assert.ok(deny.includes('Bash(security find-generic-password:*)'));
  assert.match(valueOf('--append-system-prompt'), /You are Nova.*Finds the news/);
  assert.match(valueOf('--append-system-prompt'), /Safety rules that nothing can override/);
});

test('steps show what they did and whether they worked', async () => {
  const [read, run] = steps(await talk.newRows('nova', () => talk.send('nova', 'scene:tools')));
  assert.deepEqual([read.name, read.status, read.result], ['readFile', 'completed', 'the notes']);
  assert.equal(read.detail.file, '/tmp/notes.txt');
  assert.deepEqual([run.name, run.status, run.summary], ['runCommand', 'failed', 'Fail on purpose']);
});

test('a message sent during a job joins that job', async () => {
  const rows = await talk.newRows('nova', async () => {
    await talk.send('nova', 'scene:slow');
    await until(() => heard().length, 'the first message was heard');
    await talk.send('nova', 'and one more thing scene:hello');
  });
  assert.equal(starts().length, 1);
  assert.equal(heard().length, 2);
  assert.match(heard()[1], /while you were working[\s\S]*one more thing/);
  assert.ok(answers(rows).includes('The slow job is over'));
  assert.ok(answers(rows).includes('Hello from Nova'));
  assert.ok(rows.every(row => !row.waiting));
});

test('stopping a job ends it without an error', async () => {
  const rows = await talk.newRows('nova', async () => {
    await talk.send('nova', 'scene:forever');
    await until(() => heard().length, 'the job started');
    await talk.stop('nova');
  });
  assert.ok(steps(rows).every(row => row.status !== 'pending'));
  assert.ok(!notices(rows).some(text => /exited|error/.test(text)));
});

test('a message sent right after Stop is answered in a new job', async () => {
  const rows = await talk.newRows('nova', async () => {
    await talk.send('nova', 'scene:stubborn');
    await until(() => heard().length, 'the job started');
    await talk.stop('nova');
    await talk.send('nova', 'are you free scene:hello');
  });
  assert.equal(starts().length, 2);
  assert.deepEqual(answers(rows), ['Hello from Nova']);
  assert.ok(rows.every(row => !row.waiting));
});

test('a crash is told with the last line and ends the open step', async () => {
  const rows = await talk.newRows('nova', () => talk.send('nova', 'scene:crash'));
  assert.deepEqual(notices(rows), ['Claude Code exited: out of memory']);
  assert.equal(steps(rows)[0].status, 'failed');
  const { items } = await (await brok.get('/brok/inbox')).json();
  assert.ok(items.some(item => item.botId === 'nova' && item.section === 'errors'));
});

test('an error without words is told', async () => {
  const rows = await talk.newRows('fresh', () => talk.send('fresh', 'scene:problem'));
  assert.deepEqual(notices(rows), ['The Bot hit an error: error_during_execution']);
});

test('a lost session starts again with the recent chat and the same message', async () => {
  const rows = await talk.newRows('lost', () => talk.send('lost', 'scene:hello again'));
  assert.deepEqual(answers(rows), ['Hello from Nova']);
  assert.deepEqual(notices(rows), []);
  assert.equal(starts().length, 2);
  assert.ok(!starts()[1].given.includes('--resume'));
  assert.match(heard()[0], /could not be opened[\s\S]*Hello \*\*Sam\*\*[\s\S]*scene:hello again/);
});

test('running out of the plan is told once, with the limit', async () => {
  const rows = await talk.newRows('limit', () => talk.send('limit', 'scene:limit'));
  assert.ok(notices(rows).some(text => /Out of Claude usage/.test(text)));
});

test('a heavy session is swapped for a lighter one with notes', async () => {
  const rows = await talk.newRows(
    'heavy',
    () => talk.send('heavy', 'scene:heavy'),
    async () => {
      const all = await talk.rowsOf('heavy');
      return !(await talk.isWorking('heavy')) && all.some(row => /lighter session/.test(row.text || ''));
    },
  );
  assert.ok(!answers(rows).some(text => text.includes('<handover>')));
  fs.writeFileSync(log, '');
  await talk.newRows('heavy', () => talk.send('heavy', 'scene:hello'));
  assert.ok(!starts()[0].given.includes('--resume'));
  assert.match(starts()[0].given.join(' '), /Nova was reading the news for Sam/);
});

const said = async words => answers(await talk.rowsOf('nova')).includes(words);
const portIsOpen = () =>
  fetch('http://127.0.0.1:19896').then(
    () => true,
    () => false,
  );

test('a website left running does not keep the Bot busy, and stays up', async () => {
  after(() => execFileSync('/bin/sh', ['-c', 'kill $(lsof -nP -tiTCP:19896 -sTCP:LISTEN)']));
  const from = (await talk.rowsOf('nova')).length;
  await talk.send('nova', 'scene:server');
  await until(() => said('The website is up'), 'the first answer');
  await until(portIsOpen, 'the website is up');
  await talk.send('nova', 'and how is it going? scene:tools');
  await until(() => said('Both steps are over'), 'the message was read at once');
  assert.equal(starts().length, 1);
  await until(async () => !(await talk.isWorking('nova')), 'the Bot is free again', 600);
  const rows = (await talk.rowsOf('nova')).slice(from);
  assert.ok(notices(rows).some(text => /^localhost:19896 keeps running/.test(text)));
  assert.ok(await portIsOpen());
});

test('a build left running is waited for', async () => {
  const rows = await talk.newRows('nova', () => talk.send('nova', 'scene:build'));
  assert.deepEqual(answers(rows), ['The build is running', 'The build is ready']);
});

test('a message sent while Claude is closing is read afterwards', async () => {
  await talk.send('nova', 'scene:lingers');
  await until(() => said('Nearly gone'), 'the answer');
  await new Promise(resolve => setTimeout(resolve, 300));
  await talk.send('nova', 'one last thing scene:hello');
  await until(async () => !(await talk.isWorking('nova')), 'both are over');
  assert.equal(heard().length, 2);
  assert.match(heard()[1], /one last thing/);
});

test('what a job used is written down', async () => {
  const usage = await (await brok.get('/brok/usage-data?days=7')).json();
  assert.match(JSON.stringify(usage.days), /nova/);
});

test('nothing went wrong in the backend', () =>
  assert.deepEqual(
    brok.problems.filter(line => !/refused origin/.test(line)),
    [],
  ));
