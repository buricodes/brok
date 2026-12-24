import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { chromePath, startChrome } from '../helpers/chrome.mjs';
import { openTab } from '../helpers/tab.mjs';

const THINKER = path.join(path.dirname(fileURLToPath(import.meta.url)), '../helpers/fake-thinker.mjs');
const CHROME_PORT = 9932;
const skip = chromePath ? false : 'Chrome is not installed';
let brok;
let chrome;
let tab;

before(async () => {
  if (skip) return;
  const database = structuredClone(TEAM);
  database.agents = { brok: database.agents.brok };
  database.transcripts = { brok: [] };
  [brok, chrome] = await Promise.all([
    startBrok(9930, database, { BROK_CLAUDE: THINKER }, { setupDone: false }),
    startChrome(CHROME_PORT),
  ]);
  tab = await openTab(CHROME_PORT);
  await tab.open(`${brok.url}/brok/app`);
  await tab.until(`!!document.getElementById('wkText')`, 15_000);
});
after(async () => {
  await chrome?.close();
  await brok?.stop();
});

const press = selector => tab.read(`document.querySelector(${JSON.stringify(selector)}).click()`);
const type = (id, text) =>
  tab.read(
    `(() => { const box = $('${id}'); box.focus(); box.value = ${JSON.stringify(text)}; box.dispatchEvent(new Event('input', { bubbles: true })); })()`,
  );
const textOf = selector => tab.read(`document.querySelector(${JSON.stringify(selector)})?.innerText || ''`);
const withoutErrors = () => assert.deepEqual(tab.errors.splice(0), []);

test('typing underlines the words and brings the Bots', { skip }, async () => {
  assert.equal((await textOf('.wkfoot .pri')).trim(), 'Start with Brok');
  await type('wkText', 'I answer every order by email and water forty plants');
  await tab.until(`document.querySelector('.ghost1 .mark')?.textContent === 'answer every order by email'`);
  assert.equal(await tab.read(`document.querySelectorAll('.stand.on').length`), 2);
  await press('.topics [data-v=quill]');
  assert.equal(await tab.read(`document.querySelectorAll('.stand.on').length`), 1);
  await press('.topics [data-v=quill]');
  assert.equal(await tab.read(`document.querySelectorAll('.stand.on').length`), 2);
  withoutErrors();
});

test('the Bots that could help are shown, opened and left out', { skip }, async () => {
  await press('[data-w=find]');
  await tab.until(`document.querySelectorAll('.helper').length === 2`);
  assert.match(await textOf('.week h1'), /These two could/);
  assert.equal(await tab.read(`document.querySelectorAll('.quote1 .mark').length`), 2);
  await press('.helper:nth-child(2) .flip');
  assert.equal((await textOf('[data-w=hire]')).trim(), 'Add Quill');
  await press('.helper:nth-child(2) .whois');
  assert.equal(await tab.read(`document.querySelectorAll('.more1.on').length`), 1);
  await press('.helper:nth-child(2) .flip');
  await press('[data-w=hire]');
  await tab.until(`!!document.querySelector('.ob [data-k=setup], .ob .r')`);
  assert.equal(await tab.read(`S.agents.length`), 3);
  withoutErrors();
});

test('Back returns to the same Bots', { skip }, async () => {
  await press('.ob .bk');
  await tab.until(`document.querySelectorAll('.helper').length === 2`);
  await press('[data-w=hire]');
  await tab.until(`!!document.querySelector('.ob .r')`);
});

test('the last screen says honestly who works and who waits', { skip }, async () => {
  await press('.ob .skip');
  await tab.until(`document.querySelectorAll('.atwork li').length === 2`);
  await tab.until(`document.querySelector('.atwork li').dataset.phase === 'mail'`);
  assert.match(await textOf('.wklead'), /^Quill reads your email/);
  await tab.until(`document.querySelector('.atwork li:nth-child(2)').dataset.phase === 'done'`, 15_000);
  await press('[data-w=mail]');
  await tab.until(`document.querySelector('.ob .r[aria-expanded=true]')?.dataset.v === 'email'`);
  await press('.ob .bk');
  await tab.until(`document.querySelectorAll('.atwork li').length === 2`);
  await press('[data-w=done]');
  await tab.until(`!document.querySelector('.ob')`);
  withoutErrors();
});

test('the page behind the plus button finds, adds and takes back', { skip }, async () => {
  await press('#newBtn');
  await tab.until(`view === 'hire' && !!document.getElementById('hireText')`);
  await tab.read(`$('hireText').value = 'I water forty plants'`);
  await press('.hireask button');
  await tab.until(`!!document.querySelector('.hire [data-hire=talkto]')`);
  const before = await tab.read(`S.agents.length`);
  await press('.hire [data-hire=add]');
  await tab.until(`!!document.querySelector('.hirerow.joined')`);
  assert.equal(await tab.read(`S.agents.length`), before + 1);
  await press('.hire [data-hire=undo]');
  await tab.until(`!document.querySelector('.hirerow.joined')`);
  assert.equal(await tab.read(`S.agents.length`), before);
  await tab.read(`$('hireText').value = 'something vague here'`);
  await press('.hireask button');
  await tab.until(`!!document.querySelector('[data-hire=talk]')`);
  await press('[data-hire=make]');
  await tab.until(`!!document.querySelector('.newbot')`);
  await tab.read(`closeModal()`);
  withoutErrors();
});
