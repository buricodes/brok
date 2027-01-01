import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import { useRecording } from '../helpers/recording.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';
import { answerInWords, guardCases } from './guard-cases.mjs';

useSandbox();
const { check, isFinal, plainKeys } = await import('../../backend/src/modules/mac/guard.ts');

const compare = useRecording(path.join(import.meta.dirname, 'guard-recorded.json'));
const NOTES = { name: 'Notes', bundleId: 'com.apple.Notes' };
const TERMINAL = { name: 'Terminal', bundleId: 'com.apple.Terminal' };
const FIELD = { role: 'TextField', label: 'Name' };
const verdictOf = (step, live = { app: NOTES }) => check(step, live).verdict;

test('the guard gives every answer it gave when these were recorded', () => {
  const cases = guardCases();
  const answers = {};
  const digest = crypto.createHash('sha256');
  for (const { name, step, live } of cases) {
    const answer = answerInWords(check(step, live));
    digest.update(`${name} => ${answer}\n`);
    const found = (answers[answer] ??= { times: 0, first: name });
    found.times += 1;
  }
  for (const [answer, found] of Object.entries(answers)) compare(answer, found);
  compare('every case', {
    cases: cases.length,
    digest: digest.digest('hex'),
    answers: Object.keys(answers).length,
  });
});

test('sending, buying and deleting pause, looking does not', () => {
  for (const label of ['Send', 'Buy now', 'Delete', 'Place order', 'Cancel subscription', 'Log out'])
    assert.deepEqual(check({ kind: 'press', role: 'Button', label }, { app: NOTES }), {
      verdict: 'ask',
      what: `press “${label}” in Notes`,
      key: `press:${label.toLowerCase()}:Notes`,
      final: true,
    });
  for (const label of ['View order', 'Search', 'Cancel', 'Next', '']) {
    assert.equal(isFinal(label), false);
    assert.equal(verdictOf({ kind: 'press', role: 'Button', label }), 'ok');
  }
});

test('Reply and Save only pause after something was typed', () => {
  for (const label of ['Reply', 'Save', 'Done']) {
    const step = { kind: 'press', role: 'Button', label };
    assert.equal(verdictOf(step, { app: NOTES, typed: false }), 'ok');
    assert.equal(verdictOf(step, { app: NOTES, typed: true }), 'ask');
  }
});

test('a password box is never typed into', () => {
  const live = { app: NOTES, focused: { ...FIELD, secure: true } };
  assert.equal(verdictOf({ kind: 'type', text: 'made up' }, live), 'refuse');
  assert.equal(verdictOf({ kind: 'key', keys: 'a' }, live), 'refuse');
  assert.equal(verdictOf({ kind: 'key', keys: 'tab' }, live), 'ok');
  assert.equal(
    verdictOf({ kind: 'type', text: 'made up' }, { app: NOTES, focused: { ...FIELD, secureInput: true } }),
    'refuse',
  );
});

test('a terminal gets its whole line checked and nothing pasted', () => {
  const live = { app: TERMINAL, focused: { role: 'TextArea' }, line: 'rm ' };
  assert.deepEqual(check({ kind: 'type', text: '-rf x' }, live), { verdict: 'shell', line: 'rm -rf x' });
  assert.equal(verdictOf({ kind: 'key', keys: 'cmd+v' }, live), 'refuse');
  assert.equal(verdictOf({ kind: 'menu', path: ['Edit', 'Paste'] }, live), 'refuse');
  assert.equal(verdictOf({ kind: 'press', role: 'Button', label: 'x', right: true }, live), 'ask');
});

test('Return in a terminal only goes through behind a prompt and exactly what Brok typed', () => {
  const press = (tail, line = 'ls -la') =>
    verdictOf({ kind: 'key', keys: 'return' }, { app: TERMINAL, focused: { role: 'TextArea', tail }, line });
  assert.equal(press('sam@mac ~ % ls -la'), 'ok');
  assert.equal(press('sam@mac ~ % ls -la  \n'), 'ok');
  assert.equal(press('sam@mac ~ % rm x; ls -la'), 'ask');
  assert.equal(press('Delete everything? ls -la'), 'ask');
  assert.equal(press('sam@mac ~ % ls -la', ''), 'ask');
  assert.equal(press(undefined), 'ask');
});

test('Brok’s own pages, saved keys and files that run are not simply opened', () => {
  const open = target => verdictOf({ kind: 'open', target });
  for (const target of ['http://localhost:8799/', 'localhost:8800', '/Users/sam/.ssh/id_rsa', 'a/b.txt', ''])
    assert.equal(open(target), 'refuse', target);
  for (const target of ['/tmp/x.sh', '/tmp/x.pkg', '/bin/ls', 'facetime:sam'])
    assert.equal(open(target), 'ask', target);
  for (const target of ['Notes', 'https://example.com', 'mailto:sam@example.com'])
    assert.equal(open(target), 'ok', target);
});

test('keys are read the same however they are written', () => {
  assert.equal(plainKeys('Shift + Command + D'), 'cmd+shift+d');
  assert.equal(plainKeys('enter'), 'return');
  assert.equal(plainKeys('option+delete'), 'alt+backspace');
  assert.equal(plainKeys('cmd'), 'cmd+');
  assert.equal(plainKeys(undefined), '');
});

test('a draft of several lines is only a draft, but a line break in a chat sends', () => {
  const app = { name: 'Brave Browser', bundleId: 'com.brave.Browser' };
  const verdict = (label, more = {}) =>
    check({ kind: 'type', text: 'Hi Sam,\n\nLunch?' }, { app, focused: { role: 'TextArea', label }, ...more })
      .verdict;
  assert.equal(verdict('Message Body'), 'ok');
  assert.equal(verdict('Message #team'), 'ask');
  assert.equal(verdict('Reply'), 'ask');
  assert.equal(verdict('Message body', { app: { name: 'WhatsApp' } }), 'ask');
});

test('opening a file in a program that could run it asks first', () => {
  const open = (target, app) => verdictOf({ kind: 'open', target, app });
  assert.equal(open('/tmp/costs.csv', 'Numbers'), 'ok');
  for (const app of ['Terminal', 'iTerm', 'Script Editor', 'Automator'])
    assert.equal(open('/tmp/costs.csv', app), 'ask', app);
});

test('a field that is empty on a web page is no question, emptying the bin is', () => {
  const press = (label, app) => verdictOf({ kind: 'press', role: 'Button', label }, { app });
  const BRAVE = { name: 'Brave Browser', bundleId: 'com.brave.Browser' };
  assert.equal(press('Empty', BRAVE), 'ok');
  assert.notEqual(press('Empty Trash', BRAVE), 'ok');
  assert.notEqual(press('Empty', { name: 'Finder', bundleId: 'com.apple.finder' }), 'ok');
});

test('choosing an option only asks when it does something for good', () => {
  const app = { name: 'Brave Browser', bundleId: 'com.brave.Browser' };
  const choose = (kind, label) => verdictOf({ kind, role: 'Option', label }, { app, typed: true });
  assert.equal(choose('press', 'Done'), 'ok');
  assert.equal(choose('press', 'Not started'), 'ok');
  for (const label of ['Move to Trash', 'Delete', 'Send to everyone'])
    for (const kind of ['press', 'click']) assert.notEqual(choose(kind, label), 'ok', `${kind} ${label}`);
});
