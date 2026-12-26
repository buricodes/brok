import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeElectron } from '../helpers/fake-electron.mjs';
import { loadPart } from '../helpers/mac-app.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';

const { folder } = useSandbox();
const notes = [];
const notices = [];
const mac = {
  note: (...given) => notes.push(given),
  channels: new Map(),
  questions: new Map(),
  notices,
  script: () => null,
};
const { showNotice } = await loadPart('main/notices/index.ts', fakeElectron(mac, folder));
const shown = () => notes.filter(([name]) => name === 'notice').map(([, words]) => words);
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

test('a notice names its Bot once', () => {
  showNotice({ title: 'A find', message: 'Rye bread is back', botId: 'bot_nova', botName: 'Nova' });
  showNotice({ title: 'Nova', message: 'Done', botId: 'bot_nova', botName: 'Nova' });
  assert.deepEqual(shown(), [
    { title: 'A find', subtitle: 'Nova', body: 'Rye bread is back' },
    { title: 'Nova', subtitle: '', body: 'Done' },
  ]);
});

test('a click opens the chat of that Bot, news without a Bot only opens Brok', async () => {
  notices[0].emit('click');
  await wait(150);
  const scripts = () => notes.filter(([name]) => name === 'script').map(([, , code]) => code);
  assert.match(scripts().at(-1), /openAgent\("bot_nova"\)/);
  const before = scripts().length;
  showNotice({ title: 'Brok 9 is ready', message: 'Open Brok', botId: '', botName: '' });
  notices.at(-1).emit('click');
  await wait(150);
  assert.equal(scripts().length, before);
  assert.ok(notes.some(([name]) => name === 'show'));
});
