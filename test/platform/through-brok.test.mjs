import test from 'node:test';
import assert from 'node:assert/strict';
import { startFakeNotch } from '../helpers/fake-notch-app.mjs';
import { useFakePrograms } from '../helpers/fake-programs.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';

const skip = process.platform !== 'darwin';
const notch = await startFakeNotch();
useSandbox(notch.settings);
const started = useFakePrograms(() => ({ out: '' }));
const { notify } = await import('../../backend/src/lib/notices.ts');
test.after(notch.stop);

const FIND = { title: 'A find', message: 'Rye bread is back', botId: 'bot_nova', botName: 'Nova' };

test('without the Brok app a notice still reaches the Mac', { skip }, async () => {
  await notify(FIND);
  assert.equal(started.length, 1);
  assert.equal(started[0].program, 'osascript');
});

test('an older Brok app that does not know notices falls back too', { skip }, async () => {
  notch.letIn();
  await notify(FIND);
  assert.equal(started.length, 2);
});

test('the Brok app shows it itself, with the Bot it is from', { skip }, async () => {
  notch.answers['/notice'] = () => ({ ok: true });
  await notify({ ...FIND, message: 'a'.repeat(900) });
  assert.equal(started.length, 2);
  assert.deepEqual(notch.asked.at(-1), ['/notice', { ...FIND, message: 'a'.repeat(400) }]);
});
