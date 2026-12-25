import test from 'node:test';
import assert from 'node:assert/strict';
import { useFakePrograms } from '../helpers/fake-programs.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';

const isMac = process.platform === 'darwin';
useSandbox();
const started = useFakePrograms(() => ({ out: '/tmp/a.brokbackup\n' }));
const { notify, pickFile } = await import('../../backend/src/lib/platform.ts');

const TRICKY = `${'a'.repeat(238)}\\" & (do shell script "id") & "`;
const scriptOf = given => given.slice(0, given.indexOf('--')).join('\n');
const textsOf = given => given.slice(given.indexOf('--') + 1);

test('the words of a notice are never part of the script', { skip: !isMac }, () => {
  notify(TRICKY, TRICKY);
  const { program, given } = started.at(-1);
  assert.equal(program, 'osascript');
  assert.doesNotMatch(scriptOf(given), /aaa|do shell/);
  assert.deepEqual(textsOf(given), [TRICKY.slice(0, 240), TRICKY.slice(0, 240)]);
});

test('a notice that starts like an option stays a text', { skip: !isMac }, () => {
  notify('Title', '-e beep');
  assert.deepEqual(textsOf(started.at(-1).given), ['-e beep', 'Title']);
});

test('the question of the file picker is never part of the script', { skip: !isMac }, async () => {
  assert.equal(await pickFile('Choose "one" \\'), '/tmp/a.brokbackup');
  const { given } = started.at(-1);
  assert.doesNotMatch(scriptOf(given), /one/);
  assert.deepEqual(textsOf(given), ['Choose "one" \\']);
});
