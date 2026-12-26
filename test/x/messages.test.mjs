import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { chromePath, startChrome } from '../helpers/chrome.mjs';
import { CODE, GROUP, NEW_TALK, NO_MESSAGES, startFakeX } from '../helpers/fake-x.mjs';
import { startFakeWriter } from '../helpers/fake-writer.mjs';
import { chatRow, useSandbox } from '../helpers/sandbox.mjs';

const SITE_PORT = 9614;
const CHROME_PORT = 9615;
const skip = chromePath ? false : 'Chrome is not installed';
const sandbox = useSandbox({
  BROK_X_TEST: `http://127.0.0.1:${SITE_PORT}`,
  BROK_X_PORT: String(CHROME_PORT),
  BROK_X_WAIT: '150',
  BROK_CLAUDE: '/usr/bin/false',
});
const writer = await startFakeWriter();
sandbox.writeConfig({ boxes: false, ...writer.settings });
const bot = (id, more) => ({ id, name: id, kind: 1, xPosting: true, xHandle: 'yourname', ...more });
const saved = (id, more) =>
  chatRow(id, {
    kind: 'send-message',
    message: {
      type: 'x-message',
      dm: { id, handle: 'ines', name: 'Ines', theirs: [], text: 'Hi', rev: 0, ...more },
    },
  });
sandbox.writeDatabase({
  agents: { quill: bot('quill'), off: bot('off', { xPosting: false }), old: bot('old') },
  settings: { mainAgentId: 'quill' },
  transcripts: {
    quill: [chatRow('m1', { kind: 'message', role: 'user', content: 'yep sounds good, lets do it' })],
    off: [],
    old: [saved('w1', { status: 'wait' }), saved('w2', { status: 'sending', isPressed: true })],
  },
});
const { db } = await import('../../backend/src/lib/store.ts');
const { OPS, setTell, TOOLS } = await import('../../backend/src/modules/x/index.ts');
const { findMessage } = await import('../../backend/src/modules/x/messages/card.ts');
const { inTurn } = await import('../../backend/src/modules/x/schedule/index.ts');
const told = [];
setTell((agentId, text) => told.push(text));
const draft = (agentId, input) => TOOLS.find(({ name }) => name === 'draft_x_message').run(agentId, input);
const last = agentId => db.transcripts[agentId].at(-1).body.message.dm;
const act = (name, more = {}, agentId = 'quill') => {
  const { id, rev } = last(agentId);
  return OPS[name]({ agentId, id, rev, ...more });
};
async function until(check, what) {
  for (let tries = 0; tries < 400; tries++) {
    if (check()) return;
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error(`Never happened: ${what}`);
}
const over = () => until(() => !['wait', 'sending'].includes(last('quill').status), 'it is over');

let site;
let chrome;
before(async () => {
  if (skip) return;
  [site, chrome] = await Promise.all([startFakeX(SITE_PORT), startChrome(CHROME_PORT)]);
});
after(async () => {
  await chrome?.close();
  site?.close();
  writer.stop();
});

test('a restart never sends, and never guesses', () => {
  const [waiting, pressed] = db.transcripts.old.map(({ body }) => body.message.dm);
  assert.deepEqual([waiting.status, waiting.fault.why], ['edit', 'late']);
  assert.deepEqual([pressed.status, pressed.fault.why], ['unsure', 'unsure']);
});

test('the card holds one person, and an old version is never sent', async () => {
  assert.throws(() => draft('quill', { to: '@a, @b', text: 'Hi' }), /one person/);
  assert.throws(() => draft('quill', { to: '@ines', text: ' ' }), /words of the message/);
  assert.throws(() => draft('quill', { to: '@ines', change: true, text: 'Hi' }), /no open message to @ines/);
  draft('quill', {
    to: '@ines',
    name: 'Ines Prado',
    their_messages: ['1', '2', '3', '4', '5'],
    text: 'Yes',
  });
  const { handle, name, theirs } = last('quill');
  assert.deepEqual([handle, name, theirs], ['ines', 'Ines Prado', ['2', '3', '4', '5']]);
  const { rev } = last('quill');
  assert.throws(() => draft('quill', { to: 'tom', change: true, text: 'Hi' }), /no open message to @tom/);
  draft('quill', { to: '@Ines', change: true, text: 'Yes, Friday' });
  await act('xm-edit', { rev, text: 'old words' });
  assert.equal(last('quill').text, 'Yes, Friday');
  assert.throws(() => act('xm-send', { rev }), /changed in the meantime/);
});

test('a tone rewrites it, takes the own words as a model, and can be taken back', async () => {
  writer.answer = () => '<text>yep, friday</text>';
  await act('xm-tone', { tone: 'mine' });
  assert.match(writer.asked.at(-1).system, /yep sounds good/);
  assert.deepEqual([last('quill').text, last('quill').tone], ['yep, friday', 'mine']);
  writer.answer = () => '<text>yes at 14:30</text>';
  await assert.rejects(act('xm-tone', { tone: 'shorter' }), /could not rewrite/);
  await act('xm-tone', { tone: null });
  assert.deepEqual([last('quill').text, last('quill').tone], ['Yes, Friday', undefined]);
});

test('nothing goes out while the user has not turned it on', () => {
  draft('off', { to: 'ines', text: 'Hi' });
  assert.throws(() => act('xm-send', {}, 'off'), /Turn it on first/);
});

test('Undo stops it', { skip }, async () => {
  site.reset();
  act('xm-send');
  assert.equal(last('quill').status, 'wait');
  act('xm-undo');
  await new Promise(resolve => setTimeout(resolve, 400));
  assert.deepEqual([last('quill').status, site.messages], ['edit', []]);
});

test('words for one person never land in the card of another', () => {
  draft('quill', { to: 'ines', text: 'For Ines' });
  const ines = last('quill').id;
  draft('quill', { to: 'tom', text: 'For Tom' });
  draft('quill', { to: 'ines', change: true, text: 'Shorter for Ines' });
  assert.equal(last('quill').text, 'For Tom');
  assert.equal(findMessage('quill', ines).message.text, 'Shorter for Ines');
});

test('a second Send gets its whole time to undo, even behind a busy browser', { skip }, async () => {
  site.reset();
  draft('quill', { to: 'ines', text: 'Wait for me' });
  let free;
  inTurn(() => new Promise(resolve => (free = resolve)));
  act('xm-send');
  await until(() => last('quill').isQueued, 'it waits for the browser');
  act('xm-undo');
  act('xm-send');
  const { sendAt } = last('quill');
  free();
  await until(() => last('quill').status !== 'wait', 'it goes out');
  assert.ok(Date.now() >= sendAt);
  await over();
  assert.equal(site.messages.length, 1);
});

for (const [place, handle, path] of [
  ['the old messages page', 'ines', '/messages/11-22'],
  ['the new chat page', NEW_TALK, '/i/chat/11-22'],
])
  test(`it goes out once, line by line, on ${place}`, { skip }, async () => {
    site.reset();
    draft('quill', { to: handle, text: 'Yes, Friday\n\nSee you at the tiles' });
    act('xm-send');
    await over();
    assert.equal(last('quill').status, 'sent', JSON.stringify(last('quill').fault));
    assert.deepEqual(
      site.messages.map(({ text, talk }) => [text.trim(), talk]),
      [['Yes, Friday\n\nSee you at the tiles', path]],
    );
    assert.match(told.at(-1), /Brok sent this private message/);
    assert.throws(() => act('xm-send'), /no longer be changed/);
  });

const STOPS = [
  ['they take no messages', NO_MESSAGES, {}, 'edit', 'closed'],
  ['it is a group', GROUP, {}, 'edit', 'fail'],
  ['X wants the passcode', CODE, {}, 'edit', 'check'],
  ['another account is signed in', 'ines', { handle: 'other' }, 'edit', 'who'],
  ['nobody is signed in', 'ines', { signedIn: false }, 'edit', 'out'],
  ['X refuses it', 'ines', { answer: 349 }, 'edit', 'fail'],
  ['X is too busy', 'ines', { status: 429 }, 'edit', 'fail'],
  ['X answers without a message', 'ines', { made: false }, 'unsure', 'unsure'],
  ['the line drops', 'ines', { answer: 'dropped' }, 'unsure', 'unsure'],
];
for (const [what, handle, mode, status, why] of STOPS)
  test(`it stops when ${what}, and never tries again`, { skip }, async () => {
    site.reset(mode);
    db.agents.quill.xHandle = 'yourname';
    draft('quill', { to: handle, text: 'Hello there' });
    act('xm-send');
    await over();
    const { fault } = last('quill');
    assert.deepEqual([last('quill').status, fault.why], [status, why], fault.text);
    assert.equal(site.messages.length, mode.answer === 'dropped' ? 1 : 0);
    assert.match(told.at(-1), /Do not send it yourself/);
  });
