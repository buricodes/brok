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
  await tab.until(`!!${inScreen}?.querySelector('textarea')`, 15_000);
});
after(async () => {
  await chrome?.close();
  await brok?.stop();
});

const TEAM_SIZE = `document.querySelectorAll('#list [data-agent]').length`;
const SCREEN = `[role=dialog][aria-label^="Getting started"]`;
const press = selector => tab.read(`document.querySelector(${JSON.stringify(selector)}).click()`);
const inScreen = `document.querySelector('${SCREEN}')`;
const named = words =>
  `[...${inScreen}.querySelectorAll('button')].find(one => (one.ariaLabel || one.innerText).trim().startsWith('${words}'))`;
const pressNamed = words => tab.read(`${named(words)}.click()`);
const showsNamed = words => tab.until(`!!${named(words)}`);
const countOf = selector => tab.read(`${inScreen}.querySelectorAll('${selector}').length`);
const textOf = selector => tab.read(`${inScreen}.querySelector('${selector}')?.innerText || ''`);
const type = text =>
  tab.read(
    `(() => { const box = ${inScreen}.querySelector('textarea'); box.focus(); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(box, ${JSON.stringify(text)}); box.dispatchEvent(new Event('input', { bubbles: true })); })()`,
  );
const underlined = `[...${inScreen}.querySelectorAll('span')].filter(one => getComputedStyle(one).textDecorationLine === 'underline').map(one => one.textContent)`;
const stands = count =>
  tab.until(
    `[...${inScreen}.querySelectorAll('[data-fk^=wk-]')].filter(one => getComputedStyle(one.parentElement).opacity === '1').length === ${count}`,
  );
const phaseOf = place => `${inScreen}.querySelectorAll('li[data-phase]')[${place}]?.dataset.phase`;
const withoutErrors = () => assert.deepEqual(tab.errors.splice(0), []);

test('typing underlines the words and brings the Bots', { skip }, async () => {
  await showsNamed('Start with Brok');
  await type('I answer every order by email and water forty plants');
  await tab.until(`${underlined}[0] === 'answer every order by email'`);
  await stands(2);
  await pressNamed('Email');
  await tab.until(`${named('Email')}.ariaPressed === 'false'`);
  await stands(1);
  await pressNamed('Email');
  await stands(2);
  withoutErrors();
});

test('the Bots that could help are shown, opened and left out', { skip }, async () => {
  await pressNamed('Meet it');
  await tab.until(`${inScreen}.querySelectorAll('[data-helper]').length === 2`);
  assert.match(await textOf('h1'), /These two could/);
  assert.equal(await countOf('[data-quoted]'), 2);
  await press(`${SCREEN} [data-helper]:nth-child(2) [role=switch]`);
  await tab.until(
    `[...${inScreen}.querySelectorAll('button')].some(one => one.innerText.trim() === 'Add Quill')`,
  );
  await press(`${SCREEN} [data-helper]:nth-child(2) button[aria-expanded]`);
  assert.equal(await countOf('[data-helper] button[aria-expanded=true]'), 1);
  assert.equal(await countOf('[data-helper] div[inert]'), 1);
  await press(`${SCREEN} [data-helper]:nth-child(2) [role=switch]`);
  await pressNamed('Add both');
  await showsNamed('A way to think');
  assert.equal(await tab.read(TEAM_SIZE), 3);
  withoutErrors();
});

test('Back returns to the same Bots', { skip }, async () => {
  await pressNamed('Back');
  await tab.until(`${inScreen}.querySelectorAll('[data-helper]').length === 2`);
  await pressNamed('Add both');
  await showsNamed('A way to think');
});

test('the last screen says honestly who works and who waits', { skip }, async () => {
  await pressNamed('Skip');
  await tab.until(`${phaseOf(0)} === 'mail' && !!${phaseOf(1)}`);
  assert.match(await textOf('main > p'), /^Quill reads your email/);
  await tab.until(`${phaseOf(1)} === 'done'`, 15_000);
  await pressNamed('Connect your email');
  await tab.until(`${named('Your email')}?.ariaExpanded === 'true'`);
  await pressNamed('Back');
  await tab.until(`!!${phaseOf(1)}`);
  await pressNamed('Later');
  await tab.until(`!${inScreen}`);
  withoutErrors();
});

test('the page behind the plus button finds, adds and takes back', { skip }, async () => {
  const button = words =>
    `[...document.getElementById('page').querySelectorAll('button')].find(one => (one.ariaLabel || one.innerText).startsWith('${words}'))`;
  const shows = words => tab.until(`!!${button(words)}`);
  const pressButton = words => tab.read(`${button(words)}.click()`);
  const ask = async words => {
    await tab.read(`document.querySelector('#page input').select()`);
    await tab.send('Input.insertText', { text: words });
    await pressButton('Find a Bot');
  };
  await press('[data-tour=new-bot]');
  await tab.until(`!!document.getElementById('page') && !!${button('Find a Bot')}`);
  await ask('I water forty plants');
  await shows('Open chat');
  const before = await tab.read(TEAM_SIZE);
  await pressButton('Add ');
  await shows('Say hello');
  assert.equal(await tab.read(TEAM_SIZE), before + 1);
  await pressButton('Undo');
  await tab.until(`!${button('Say hello')}`);
  assert.equal(await tab.read(TEAM_SIZE), before);
  await ask('something vague here');
  await shows('Talk it over');
  await pressButton('Make one yourself');
  await tab.until(`document.getElementById('modal').innerText.includes('Create New Bot')`);
  await tab.read(
    `[...document.querySelectorAll('#modal button')].find(one => one.innerText === 'Cancel').click()`,
  );
  withoutErrors();
});
