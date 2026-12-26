import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { chromePath, startChrome } from '../helpers/chrome.mjs';
import { openNotch, QUIET } from '../helpers/notch-page.mjs';

const CHROME_PORT = 9882;
const skip = chromePath ? false : 'Chrome is not installed';
const ASK = {
  id: 'p1',
  requestId: 'r1',
  kind: 'approval',
  botId: 'nova',
  botName: 'Nova',
  summary: 'npm test',
};
const JOB = {
  id: 'nova',
  name: 'Nova',
  startedAt: Date.now(),
  step: 'Reading notes.md',
  kind: 'read',
  word: 'reading',
  steps: ['Looked around', 'Reading notes.md'],
};
const LINE = 'All went well and nothing needs you today. ';
let chrome;
let notch;

before(async () => {
  if (!skip) chrome = await startChrome(CHROME_PORT);
});
beforeEach(async () => {
  if (!skip) notch = await openNotch(CHROME_PORT);
});
after(() => chrome?.close());

test('it opens under the mouse and closes again', { skip }, async () => {
  await notch.sees('closed');
  await notch.point(true);
  await notch.sees('open');
  assert.match(await notch.text(), /All quiet/);
  assert.deepEqual(await notch.did('setInteractive'), [[true]]);
  await notch.point(false);
  await notch.sees('closed');
  assert.deepEqual((await notch.did('setInteractive')).at(-1), [false]);
  assert.deepEqual(notch.errors, []);
});

test('a request pops up, and Allow answers exactly that one', { skip }, async () => {
  await notch.take({ pending: [ASK] });
  await notch.sees('ask');
  assert.match(await notch.text(), /Nova wants your OK[\s\S]*npm test/);
  await notch.take({ pending: [] });
  await notch.press('Allow');
  await notch.until(`asked.some(([to]) => to === '/brok/approve')`);
  assert.deepEqual(await notch.asked('/brok/approve'), [{ requestId: 'r1', resolution: 1 }]);
  await notch.until(`content.innerText.includes('Allowed')`);
  assert.deepEqual(notch.errors, []);
});

test('something that waits for you comes first when you open it', { skip }, async () => {
  await notch.take({ pending: [ASK], working: [JOB] });
  await notch.sees('ask');
  await notch.press('Deny');
  await notch.until(`asked.some(([to]) => to === '/brok/approve')`);
  await notch.point(true);
  await notch.until(`content.innerText.includes('NEEDS YOU') || content.innerText.includes('Needs you')`);
  assert.equal((await notch.asked('/brok/approve'))[0].resolution, 2);
});

test('a working Bot shows its steps, and Stop stops only that Bot', { skip }, async () => {
  await notch.take({ working: [JOB] });
  await notch.until(`!!document.querySelector('[data-peek="bot:nova"]')`);
  await notch.point(true);
  await notch.press('Nova');
  await notch.sees('bot');
  assert.match(await notch.text(), /Looked around[\s\S]*Reading notes\.md/);
  await notch.press('Stop');
  assert.deepEqual(await notch.asked('/rpc/BotService/InterruptAgentRun'), [{ agentId: 'nova' }]);
});

test('talking sends the words to Brok, then the answer is spoken', { skip }, async () => {
  await notch.read(`rows.push({ id: 'old', seq: 1, kind: 'message', role: 'user', content: 'x' }) && 1`);
  await new Promise(resolve => setTimeout(resolve, 1400));
  await notch.say('onTalk');
  await notch.until(`!!window.hearing`);
  await notch.read(`hear('What is on my list?')`);
  await notch.until(`asked.some(([to]) => to.endsWith('SendUserMessage'))`);
  const [{ agentId, text }] = await notch.asked('/rpc/BotService/SendUserMessage');
  assert.deepEqual([agentId, text], ['brok', '[voice] What is on my list?']);
  await notch.read(
    `rows.push({ id: 'new', seq: 2, kind: 'message', role: 'assistant', content: '${LINE}' }) && 1`,
  );
  await notch.until(`document.querySelector('.words')?.dataset.mode === 'say'`);
  assert.deepEqual(await notch.asked('/brok/speak'), [{ text: LINE.trim(), isTalk: true }]);
  assert.deepEqual(notch.errors, []);
});

test('a spoken yes answers the request instead of going to Brok', { skip }, async () => {
  await notch.take({ pending: [ASK] });
  await notch.sees('ask');
  await notch.say('onTalk');
  await notch.until(`!!window.hearing`);
  await notch.read(`hear('Yes, go ahead please.')`);
  await notch.until(`asked.some(([to]) => to === '/brok/approve')`);
  assert.deepEqual(await notch.asked('/brok/approve'), [{ requestId: 'r1', resolution: 1 }]);
  assert.deepEqual(await notch.asked('/rpc/BotService/SendUserMessage'), []);
  await notch.until(`asked.some(([to]) => to === '/brok/speak')`);
  await notch.take({ pending: [] });
  await new Promise(resolve => setTimeout(resolve, 2500));
  await notch.read(`(window.hearing = null, 1)`);
  await notch.say('onTalk');
  await notch.until(`!!window.hearing`);
});

test('dictation types while you speak and tidies at the end', { skip }, async () => {
  await notch.say('onDictateStart', { lead: ' ', relaxed: true, target: 7 });
  await notch.until(`!!window.hearing`);
  await notch.read(`hear('Hello World how', { open: true })`);
  await notch.until(`did.some(([what]) => what === 'liveType')`);
  assert.deepEqual(await notch.did('liveType'), [[0, ' hello world how']]);
  await notch.read(`hear('Hello World how are you.')`);
  await notch.say('onDictateStop');
  await notch.until(`did.some(([what]) => what === 'replaceTyped')`);
  assert.deepEqual(await notch.did('replaceTyped'), [
    [' hello world how are you', ' hello world, how are you ', 7],
  ]);
  await notch.sees('closed');
  assert.deepEqual(await notch.asked('/rpc/BotService/SendUserMessage'), []);
  assert.deepEqual(notch.errors, []);
});

test('a blocked microphone says so and opens the right settings', { skip }, async () => {
  await notch.read(`(window.noMicrophone = true)`);
  await notch.say('onTalk');
  await notch.sees('done');
  assert.match(await notch.text(), /not letting Brok listen/);
  await notch.press('Open');
  assert.deepEqual((await notch.did('openApp')).at(-1), [{ page: 'settings', view: 'voice' }]);
});

test('a card opens, ticks and tells Brok what was pressed', { skip }, async () => {
  const items = [
    { text: 'Call Sam', done: false },
    { text: 'Post it', do: { label: 'Do it', send: 'Post it' } },
  ];
  await notch.say('onCard', { id: 'card_1', title: '<b>Today</b>', items });
  await notch.point(true);
  await notch.sees('open');
  await notch.read(`document.querySelector('.cardbtn').click()`);
  await notch.sees('card');
  assert.match(await notch.text(), /<b>Today<\/b>/);
  await notch.read(`document.querySelector('[role=checkbox]').click()`);
  assert.deepEqual(await notch.read(`did.find(([what]) => what === 'cardState')[1].done`), [true, null]);
  await notch.press('Do it');
  assert.deepEqual(await notch.did('cardSend'), [
    ['Post it\n(From your card "<b>Today</b>". Ticked: Call Sam. Not ticked: nothing.)'],
  ]);
  assert.deepEqual(notch.errors, []);
});

test('an answer to something you sent is shown, not spoken', { skip }, async () => {
  await notch.read(
    `alerts.push(${JSON.stringify({ ts: Date.now() + 1e6, kind: 'answer', botId: 'nova', title: 'Nova answered', about: 'You sent a page', message: '**Mostly true.** It is.' })}) && 1`,
  );
  await notch.sees('answer');
  assert.match(
    await notch.text(),
    /Nova answered[\s\S]*Mostly true\. It is\.[\s\S]*Open chat\s+Copy\s+Later/,
  );
  await notch.press('Copy');
  assert.deepEqual(await notch.did('copyText'), [['**Mostly true.** It is.']]);
  assert.deepEqual(await notch.asked('/brok/speak'), []);
});

test('the shortcut stops a job on the Mac, and nothing else', { skip }, async () => {
  const mac = { id: 1, goal: 'g', doing: 'Looking', steps: [], said: [], stopped: '', startedAt: Date.now() };
  await notch.take({ mac });
  await notch.until(`content.innerText.includes('Looking')`);
  assert.deepEqual(await notch.did('glow'), [[true]]);
  await notch.take(QUIET);
  await notch.say('onTalk');
  assert.equal((await notch.asked('/brok/mac/stop')).length, 1);
  assert.equal(await notch.read(`!!window.hearing`), false);
});
