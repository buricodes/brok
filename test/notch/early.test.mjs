import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { chromePath, startChrome } from '../helpers/chrome.mjs';
import { openNotch } from '../helpers/notch-page.mjs';

const CHROME_PORT = 9556;
const skip = chromePath ? false : 'Chrome is not installed';
const EARLY = '/brok/mac/early';
const SEND = '/rpc/BotService/SendUserMessage';
const job = more => ({
  id: 7,
  botId: 'brok',
  goal: 'x',
  doing: 'Opening linear.app',
  steps: [],
  said: [],
  stopped: '',
  startedAt: Date.now() - 5000,
  ...more,
});
let chrome;
let notch;
const listens = () => notch.until(`!!window.hearing`);
const hear = words => notch.read(`(hear(${JSON.stringify(words)}), 1)`);

before(async () => {
  if (!skip) chrome = await startChrome(CHROME_PORT);
});
beforeEach(async () => {
  if (skip) return;
  notch = await openNotch(CHROME_PORT);
  await notch.read(`rows.push({ id: 'old', seq: 1, kind: 'message', role: 'user', content: 'x' })`);
  await new Promise(resolve => setTimeout(resolve, 1300));
  await notch.say('onTalk');
  await listens();
});
after(() => chrome?.close());

test('the words go to the hands while they are spoken, and the job shows under them', { skip }, async () => {
  await notch.read(`(hear('Open Linear and find', { open: true }), 1)`);
  await notch.until(`asked.some(([to]) => to === '${EARLY}')`);
  const [first] = await notch.asked(EARLY);
  assert.equal(first.said, 'Open Linear and find');
  assert.ok(first.turn);
  assert.deepEqual(await notch.asked(SEND), []);
  await notch.take({ mac: job() });
  await notch.until(`content.innerText.includes('Opening linear.app')`);
  assert.match(await notch.text(), /On your Mac/);
});

test('while Brok works it keeps listening, small, and takes what you add', { skip }, async () => {
  await hear('Open Linear and find the login bug.');
  await notch.until(`asked.filter(([to]) => to === '${SEND}').length === 1`);
  await notch.read(`(window.hearing = null, 1)`);
  await notch.take({ mac: job() });
  await listens();
  await notch.sees('closed');
  await hear('Mark it as urgent please.');
  await notch.until(`asked.filter(([to]) => to === '${SEND}').length === 2`);
  const sent = await notch.asked(SEND);
  assert.equal(sent[1].text, '[voice] Mark it as urgent please.');
  await notch.read(`(window.hearing = null, 1)`);
  await listens();
});

test('a goodbye takes back what was started', { skip }, async () => {
  await hear('Goodbye.');
  await notch.until(`asked.some(([to]) => to === '${EARLY}/drop')`);
  assert.deepEqual(await notch.asked(SEND), []);
});

test('a noise just after the job does not end the talk before the reply', { skip }, async () => {
  await hear('Open Linear and find the login bug.');
  await notch.until(`asked.filter(([to]) => to === '${SEND}').length === 1`);
  await notch.read(`(window.hearing = null, 1)`);
  await notch.take({ mac: job() });
  await listens();
  await notch.take({ mac: null });
  await hear(' ');
  await notch.read(`new Promise(done => setTimeout(() => done(1), 3500))`);
  await notch.read(`(window.hearing = null, 1)`);
  const reply = { id: 'r1', seq: 50, kind: 'message', role: 'assistant', content: 'It is there.' };
  await notch.read(`(rows.push(${JSON.stringify(reply)}), 1)`);
  await listens();
});

test('a click on the notch during a job listens to you, and never hangs up', { skip }, async () => {
  await hear('Open Linear and find the login bug.');
  await notch.until(`asked.filter(([to]) => to === '${SEND}').length === 1`);
  await notch.read(`(window.hearing = null, 1)`);
  await notch.take({ mac: job() });
  await listens();
  await notch.sees('closed');
  await notch.read(`(document.getElementById('notch').click(), 1)`);
  await notch.sees('talk');
  assert.match(await notch.text(), /Listening/);
  await hear('Use the other window please.');
  await notch.until(`asked.filter(([to]) => to === '${SEND}').length === 2`);
  assert.equal((await notch.asked('/brok/mac/stop')).length, 0);
});

const SHORT = '/brok/mac/short';
const sentTo = address => `asked.filter(([to]) => to === '${address}').length`;

test('a short command is done at once, and it listens for the next one', { skip }, async () => {
  await notch.read(`(window.canBeShort = true, window.first = hearing, hear('Scroll down.'), 1)`);
  await notch.until(`${sentTo(SHORT)} === 1`);
  assert.deepEqual(await notch.asked(SHORT), [{ said: 'Scroll down.' }]);
  await notch.until(`window.hearing !== window.first`);
  await hear('Next.');
  await notch.until(`${sentTo(SHORT)} === 2`);
  assert.deepEqual(await notch.asked(SEND), []);
});

test('a short command that cannot be done goes to Brok', { skip }, async () => {
  await hear('Next.');
  await notch.until(`${sentTo(SEND)} === 1`);
  const [sent] = await notch.asked(SEND);
  assert.equal(sent.text, '[voice] Next.');
  assert.equal((await notch.asked(SHORT)).length, 1);
});

test('while Brok works, a short command is told to it as before', { skip }, async () => {
  await notch.take({ mac: job() });
  await hear('Next.');
  await notch.until(`${sentTo(SEND)} === 1`);
  assert.deepEqual(await notch.asked(SHORT), []);
});
