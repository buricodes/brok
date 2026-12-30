import test from 'node:test';
import assert from 'node:assert/strict';
import { useSandbox } from '../helpers/sandbox.mjs';

useSandbox({});
const { isHarmless } = await import('../../backend/src/modules/mac/job/early/harmless.ts');
const { Hearing } = await import('../../backend/src/modules/mac/job/early/hearing.ts');

const BRAVE = { name: 'Brave', bundleId: 'com.brave.Browser' };
const judge = (step, { focused = {}, app = BRAVE, more = '', ...job } = {}) => {
  const hearing = new Hearing('write to Sam');
  hearing.tell();
  if (more) hearing.hear(`write to Sam ${more}`);
  return isHarmless({ hearing, agentId: 'brok', ...job }, step, { app, focused });
};
const press = (label, role = 'Button', given = {}) => judge({ kind: 'press', role, label }, given);
const type = (text, focused, given = {}) =>
  judge({ kind: 'type', text, ...given.step }, { focused, ...given });

test('buttons that only open something may be pressed while they speak', () => {
  for (const label of ['Compose', 'New message', 'Search', 'More options', 'Next page', 'Back', 'New issue'])
    assert.equal(press(label), true, label);
});

test('buttons that do something, or that nobody knows, wait', () => {
  const waiting = [
    'Send',
    'Delete',
    'Save',
    'Buy now',
    'Follow',
    'Reply',
    'Play',
    'Sign out',
    'Create',
    'OK',
  ];
  for (const label of [...waiting, 'Close', 'Next, pay now', 'Open and send', 'Senden', '', 'Zzz'])
    assert.equal(press(label), false, label);
  assert.equal(press('Open', 'CheckBox', {}) && press('Dark mode', 'CheckBox'), false);
  assert.equal(judge({ kind: 'press', role: 'Button', label: 'More', place: 'panel' }), false);
  assert.equal(judge({ kind: 'press', role: 'Button', label: 'More', right: true }), false);
});

test('links are followed only where Brok opened something itself', () => {
  assert.equal(press('Prices', 'Link'), false);
  assert.equal(press('Prices', 'Link', { hasOpened: true }), true);
  for (const label of ['Log out', 'Unsubscribe', 'Add to basket', 'Delete'])
    assert.equal(press(label, 'Link', { hasOpened: true }), false, label);
});

test('typing goes into an empty field, or on from Brok’s own words', () => {
  const field = { role: 'TextField', label: 'To' };
  const body = { role: 'TextArea', label: 'Message body' };
  assert.equal(type('Sam', field), true);
  assert.equal(type('Hello', body), true);
  assert.equal(type('Hi Sam,\n\nHello', body), true);
  assert.equal(type('Hi\n', { role: 'TextArea', label: 'Message #team' }), false);
  assert.equal(type(' there', { ...body, tail: 'Hello' }, { typedEarly: 'Hello' }), true);
  assert.equal(type('Bye', { ...body, tail: 'Their own draft' }), false);
  assert.equal(type('Bye', { ...body, tail: 'Dear mum, Hello' }, { typedEarly: 'Hello' }), false);
  assert.equal(type('Bye', { ...body, tail: 'Theirs' }, { step: { replace: true } }), false);
  assert.equal(type('Bye', { ...field, selected: 'theirs' }), false);
  assert.equal(type('Hello\n', field), false);
  assert.equal(type('x', { role: 'Button', label: 'Search' }), false);
  assert.equal(type('x', { ...field, secure: true }), false);
});

test('Return only searches, and other keys wait', () => {
  const key = (keys, focused) => judge({ kind: 'key', keys }, { focused });
  assert.equal(key('return', { role: 'TextField', label: 'Search mail' }), true);
  assert.equal(key('return', { role: 'TextField', label: 'Message' }), false);
  assert.equal(key('return', { role: 'TextField', label: 'Subject' }), false);
  assert.equal(key('tab', { role: 'TextField', label: 'To' }), true);
  assert.equal(key('backspace', {}), false);
  assert.equal(key('cmd+w', {}), false);
  assert.equal(key('space', { role: 'Button', label: 'Send' }), false);
});

test('a change of mind, a terminal and the settings hold everything back', () => {
  for (const more of ['about the rent', 'but do not', 'but do not send it yet', "and don't send it"])
    assert.equal(press('Compose', 'Button', { more }), true, more);
  for (const more of [
    'no wait',
    'actually leave it',
    "don't do it",
    'not Sam',
    'do not do that',
    'I mean Tom',
  ])
    assert.equal(press('Compose', 'Button', { more }), false, more);
  assert.equal(
    press('Search', 'Button', { app: { name: 'Terminal', bundleId: 'com.apple.Terminal' } }),
    false,
  );
  assert.equal(
    press('Search', 'Button', { app: { name: 'System Settings', bundleId: 'com.apple.systempreferences' } }),
    false,
  );
});
