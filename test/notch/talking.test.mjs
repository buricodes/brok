import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { chromePath, startChrome } from '../helpers/chrome.mjs';
import { openNotch } from '../helpers/notch-page.mjs';

const [CHROME_PORT, PICTURE_PORT] = [9546, 9549];
const PICTURE =
  '<svg xmlns="http://www.w3.org/2000/svg" width="60" height="40"><rect width="60" height="40" fill="#a63"/></svg>';
const skip = chromePath ? false : 'Chrome is not installed';
const NOTHING = { language: '', changed: null, lookups: [], found: [] };
const LOOKUP = { id: 'look1', title: 'A table for fourteen', step: 'Searching the web' };
const TALKS = '/brok/talk/ended';
let chrome;
let pictures;
let notch;

const reply = (seq, content, more = {}) =>
  notch.read(
    `rows.push(${JSON.stringify({ id: `row${seq}`, seq, kind: 'message', role: 'assistant', content, ...more })})`,
  );
const mode = wanted => notch.until(`document.querySelector('.words')?.dataset.mode === '${wanted}'`);
const listens = () => notch.until(`!!window.hearing && document.body.dataset.view === 'talk'`);
const listensAgain = async () => {
  await notch.until(`!!window.hearing && content.innerText.includes('Listening')`);
};
async function sayAloud(words, times) {
  await notch.read(`hear(${JSON.stringify(words)})`);
  await notch.until(`asked.filter(([to]) => to.endsWith('SendUserMessage')).length === ${times}`);
  await notch.read(`(window.hearing = null, 1)`);
}

before(async () => {
  if (skip) return;
  pictures = http.createServer((_, response) =>
    response.setHeader('content-type', 'image/svg+xml').end(PICTURE),
  );
  await new Promise(resolve => pictures.listen(PICTURE_PORT, '127.0.0.1', resolve));
  chrome = await startChrome(CHROME_PORT);
});
beforeEach(async () => {
  if (skip) return;
  notch = await openNotch(CHROME_PORT, `http://127.0.0.1:${PICTURE_PORT}`);
  await notch.take({ talk: NOTHING });
  await notch.read(`rows.push({ id: 'old', seq: 1, kind: 'message', role: 'user', content: 'x' })`);
  await new Promise(resolve => setTimeout(resolve, 1300));
  await notch.say('onTalk');
  await listens();
});
after(() => {
  chrome?.close();
  pictures?.close();
});

test('you can keep talking while something is looked up', { skip }, async () => {
  await sayAloud('Where can fourteen of us eat?', 1);
  await notch.take({ talk: { ...NOTHING, lookups: [LOOKUP] } });
  await reply(2, 'On it, and we can keep talking.');
  await mode('say');
  await listensAgain();
  assert.match(await notch.text(), /A table for fourteen\s+Searching the web/);
  assert.equal(await notch.read(`document.querySelector('.panel, #panel')?.offsetWidth ?? 460`), 460);
  await notch.take({ talk: { ...NOTHING, found: [{ name: 'Linde', picture: 'abc' }] } });
  await reply(3, 'The long answer nobody reads out.', { lookup: true });
  await reply(4, 'Für vierzehn: Linde has one long table.');
  await notch.until(`!!document.querySelector('.word-picture')`);
  const spoken = (await notch.asked('/brok/speak')).map(({ text }) => text);
  assert.deepEqual(spoken, ['On it, and we can keep talking.', 'Für vierzehn: Linde has one long table.']);
  assert.equal(
    await notch.read(`document.querySelector('.word-picture').parentElement.innerText.trim()`),
    'Linde',
  );
  assert.doesNotMatch(await notch.text(), /A table for fourteen/);
  assert.deepEqual(await notch.asked(TALKS), []);
  await listensAgain();
  await notch.read(`hear('Goodbye.')`);
  await notch.until(`asked.some(([to]) => to === '${TALKS}')`);
  const [talk] = await notch.asked(TALKS);
  assert.deepEqual(
    talk.lines.map(({ who, text }) => [who, text]),
    [
      ['you', 'Where can fourteen of us eat?'],
      ['brok', spoken[0]],
      ['brok', spoken[1]],
    ],
  );
  assert.deepEqual(notch.errors, []);
});

test('ending the talk yourself ends it, also while something is looked up', { skip }, async () => {
  await sayAloud('Find a florist.', 1);
  await notch.take({ talk: { ...NOTHING, lookups: [LOOKUP] } });
  await reply(2, 'On it.');
  await listensAgain();
  await notch.say('onTalk');
  await notch.until(`asked.some(([to]) => to === '${TALKS}')`);
  await notch.read(`(window.hearing = null, 1)`);
  await reply(3, 'I found one around the corner.');
  await mode('say');
  await notch.sees('closed');
  assert.equal(await notch.read(`window.hearing`), null);
});

test('a new language shows for a moment and is gone', { skip }, async () => {
  await sayAloud('Let us speak German.', 1);
  const changed = { id: Date.now(), text: 'German is on now' };
  await notch.take({ talk: { ...NOTHING, language: 'de', changed } });
  await notch.until(`!!document.querySelector('.swapped')`);
  assert.match(await notch.text(), /German is on now/);
  await notch.until(`!document.querySelector('.swapped')`);
  assert.doesNotMatch(await notch.text(), /German is on now/);
  await reply(2, 'Gerne, worüber reden wir?');
  await listensAgain();
  await notch.read(`hear('Tschüss.')`);
  await notch.until(`asked.some(([to]) => to === '${TALKS}')`);
});

async function restWithResult() {
  await sayAloud('Find a florist.', 1);
  await notch.take({ talk: { ...NOTHING, lookups: [LOOKUP] } });
  await reply(2, 'On it.');
  await listensAgain();
  await notch.until(`!content.innerText.includes('Listening')`, 12_000);
  await notch.read(`(window.hearing = null, 1)`);
  await notch.take({ talk: NOTHING });
  await reply(3, 'I found a florist around the corner who is open until late tonight.');
  await mode('say');
}
const staysClosed = async () => {
  await new Promise(resolve => setTimeout(resolve, 2500));
  assert.equal(await notch.read(`window.hearing`), null);
};

test('a quiet talk goes on by itself once the answer is spoken', { skip }, async () => {
  await restWithResult();
  await listensAgain();
  assert.deepEqual(await notch.asked(TALKS), []);
});

test('a click while the answer is spoken ends the talk', { skip }, async () => {
  await restWithResult();
  await notch.say('onTalk');
  await staysClosed();
});

test('dictating while the answer is spoken types, and never goes to Brok', { skip }, async () => {
  await restWithResult();
  await notch.say('onDictateStart', { lead: '', relaxed: false, target: 7 });
  await notch.until(`!!window.hearing`);
  await notch.read(`hear('Milk and bread.')`);
  await notch.say('onDictateStop');
  await notch.until(`did.some(([what]) => what === 'replaceTyped' || what === 'insertText')`);
  assert.equal((await notch.asked('/rpc/BotService/SendUserMessage')).length, 1);
});

test('a talk is sent again when Brok was not there to take it', { skip }, async () => {
  await sayAloud('Good evening Brok.', 1);
  await notch.read(`(window.realFetch = window.fetch, window.fetch = async (address, options) => {
    if (String(address).includes('${TALKS}') && !window.failed) {
      window.failed = true;
      throw new Error('gone');
    }
    return realFetch(address, options);
  }, 1)`);
  await notch.say('onTalk');
  await notch.until(`window.failed && asked.some(([to]) => to === '${TALKS}')`);
  assert.equal((await notch.asked(TALKS)).length, 1);
});
