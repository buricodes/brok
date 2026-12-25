import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { startBrok } from '../helpers/brok.mjs';
import { chromePath, startChrome } from '../helpers/chrome.mjs';
import { openTab } from '../helpers/tab.mjs';
import { chatRow } from '../helpers/sandbox.mjs';

const CHROME_PORT = 9977;
const canRun = chromePath && spawnSync('ffmpeg', ['-version']).status === 0;
const skip = canRun ? false : 'Chrome or ffmpeg is not installed';
const titles = ['Pick the bread', 'Choose a time', 'It lands on your list'];
const filmRow = (id, film) => chatRow(id, { kind: 'send-message', message: { type: 'film-card', film } });
const stopped = {
  title: 'Order bread',
  status: 'stopped',
  parts: titles.map(title => ({ title })),
  at: 2,
  turn: 1,
  why: '“Ada” never appeared',
};
const ready = {
  ...stopped,
  status: 'ready',
  parts: titles.map((title, index) => ({ title, from: index * 2 })),
  seconds: 6,
  width: 640,
  height: 400,
  open: { url: 'http://localhost:1/' },
  file: '/nowhere/film.mp4',
};
let brok;
let chrome;
let tab;

function makeFilm() {
  const file = path.join(process.env.HOME, 'Brok/film.mp4');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  spawnSync('ffmpeg', [
    ...['-v', 'error', '-f', 'lavfi', '-i', 'testsrc=s=640x400:d=6:r=10', '-pix_fmt', 'yuv420p', file],
  ]);
  return file;
}
function databaseWithFilms() {
  const agents = {
    brok: { id: 'brok', name: 'Brok', kind: 1 },
    forge: { id: 'forge', name: 'Forge', kind: 1 },
  };
  const films = [stopped, ready, { ...ready, file: makeFilm() }];
  const forge = films.map((film, index) => filmRow(`row${index + 1}`, film));
  return { agents, settings: { mainAgentId: 'brok' }, transcripts: { brok: [], forge } };
}

before(async () => {
  if (skip) return;
  [brok, chrome] = await Promise.all([startBrok(9974, databaseWithFilms), startChrome(CHROME_PORT)]);
  tab = await openTab(CHROME_PORT);
  await tab.open(`${brok.url}/brok/app`);
  await tab.until('window.brokReady');
  await tab.read(`openAgent('forge')`);
  await tab.until(`document.querySelectorAll('[data-line] video, [data-line] ol').length === 3`);
  await tab.until(`document.querySelector('[data-line="r:row2"]').innerText.includes('was deleted')`);
  await tab.until(`document.querySelector('[data-line="r:row3"] video')?.readyState > 0`);
});
after(async () => {
  await chrome?.close();
  await brok?.stop();
});

const FILM = `document.querySelector('[data-line="r:row3"]')`;
const buttonSaying = words =>
  `[...${FILM}.querySelectorAll('button')].find(each => each.innerText === '${words}')`;
const press = words => tab.read(`${buttonSaying(words)}.click()`);
const playButton = `getComputedStyle(${FILM}.querySelector('[aria-label="Play the film"]')).opacity`;
const withoutErrors = () => assert.deepEqual(tab.errors.splice(0), []);

test('a film that stopped says where and why', { skip }, async () => {
  const text = await tab.read(`document.querySelector('[data-line="r:row1"]').innerText`);
  assert.match(text, /There is no film this time/);
  assert.match(text, /It stopped at “It lands on your list”/);
  assert.match(text, /“Ada” never appeared/);
  assert.equal(await tab.read(`document.querySelector('[data-line="r:row1"] canvas')`), null);
});

test('a part jumps to its moment and plays', { skip }, async () => {
  await press(titles[1]);
  await tab.until(`document.querySelector('[data-line="r:row3"] video').currentTime > 2.1`);
  await tab.until(`${playButton} === '0'`);
  await tab.read(`document.querySelector('[data-line="r:row3"] video').click()`);
  await tab.until(`${playButton} === '1'`);
  withoutErrors();
});

test('a spot in the film goes to the Bot with a picture', { skip }, async () => {
  await press('Point at something');
  await tab.read(`(() => {
    const video = document.querySelector('[data-line="r:row3"] video');
    const box = video.getBoundingClientRect();
    const spot = { clientX: box.x + box.width / 2, clientY: box.y + box.height / 4, bubbles: true };
    video.dispatchEvent(new MouseEvent('click', spot));
  })()`);
  await tab.until(`document.activeElement.placeholder === 'What should change here?'`);
  await press('Send to Forge');
  await tab.until(`document.getElementById('toast').textContent.includes('Write what should change')`);
  await tab.send('Input.insertText', { text: 'Make this bigger' });
  await press('Send to Forge');
  await tab.until(`!!document.querySelector('[data-line^="f:"] img')`);
  const said = await tab.read(
    `[...document.querySelectorAll('[data-message=own] .msg, [data-message=own] [data-words]')].at(-1).innerText`,
  );
  assert.equal(said, `1. ${titles[1]}: Make this bigger`);
  const { rows } = await (await brok.get('/brok/app/rows?agent=forge')).json();
  const sent = rows.findLast(({ b }) => b.role === 'user' && b.kind === 'message').b.content;
  assert.match(sent, /50% from the left and 25% from the top/);
  withoutErrors();
});

test('the line under the message box changes when it films', { skip }, async () => {
  const words = () => tab.read(`document.getElementById('filmHow').innerText`);
  await tab.until(`!document.getElementById('filmHow').hidden`);
  assert.equal(await words(), 'Forge films what it builds when there is something to see');
  await tab.read(`document.querySelector('#filmHow button').click()`);
  await tab.until(`document.querySelector('#filmHow').innerText.endsWith('only when I ask')`);
  await new Promise(resolve => setTimeout(resolve, 200));
  const { bots } = await (await brok.get('/brok/bots')).json();
  assert.equal(bots.find(bot => bot.id === 'forge').films, 'ask');
  await tab.read(`openAgent('brok')`);
  await tab.until(`document.getElementById('filmHow').hidden`);
});

test('a deleted film says so', { skip }, async () => {
  await tab.read(`openAgent('forge')`);
  await tab.until(`document.querySelector('[data-line="r:row2"]').innerText.includes('was deleted')`);
  withoutErrors();
});
