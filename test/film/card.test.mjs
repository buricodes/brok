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
let brok;
let chrome;
let tab;

before(async () => {
  if (skip) return;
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
  const agents = {
    brok: { id: 'brok', name: 'Brok', kind: 1 },
    forge: { id: 'forge', name: 'Forge', kind: 1 },
  };
  const transcripts = { brok: [], forge: [filmRow('row1', stopped), filmRow('row2', ready)] };
  const database = { agents, settings: { mainAgentId: 'brok' }, transcripts };
  [brok, chrome] = await Promise.all([startBrok(9974, database), startChrome(CHROME_PORT)]);
  const file = path.join(process.env.HOME, 'Brok/film.mp4');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  spawnSync('ffmpeg', [
    ...['-v', 'error', '-f', 'lavfi', '-i', 'testsrc=s=640x400:d=6:r=10', '-pix_fmt', 'yuv420p', file],
  ]);
  tab = await openTab(CHROME_PORT);
  await tab.open(`${brok.url}/brok/app`);
  await tab.until(`document.querySelectorAll('#list [data-agent]').length > 0`);
  await tab.read(`openAgent('forge')`);
  await tab.until(`document.querySelectorAll('.film').length === 2`);
  await tab.until(`document.querySelector('[data-row=row2]').innerText.includes('was deleted')`);
  await tab.read(`(() => {
    const { b } = rows.get('row2');
    const film = { ...b.message.film, file: ${JSON.stringify(file)} };
    rows.set('row3', { id: 'row3', b: { ...b, message: { ...b.message, film } } });
    order.splice(order.indexOf('row2'), 1, 'row3');
    renderChat();
  })()`);
  await tab.until(`document.querySelector('[data-row=row3] video')?.readyState > 0`);
});
after(async () => {
  await chrome?.close();
  await brok?.stop();
});

const press = name => tab.read(`document.querySelector('[data-row=row3] [data-film=${name}]').click()`);
const withoutErrors = () => assert.deepEqual(tab.errors.splice(0), []);

test('a film that stopped says where and why', { skip }, async () => {
  const text = await tab.read(`document.querySelector('[data-row=row1]').innerText`);
  assert.match(text, /There is no film this time/);
  assert.match(text, /It stopped at “It lands on your list”/);
  assert.match(text, /“Ada” never appeared/);
  assert.equal(await tab.read(`document.querySelector('[data-row=row1] canvas')`), null);
});

test('a part jumps to its moment and plays', { skip }, async () => {
  await tab.read(`document.querySelectorAll('[data-row=row3] [data-film=part]')[1].click()`);
  await tab.until(`document.querySelector('[data-row=row3] video').currentTime > 2.1`);
  assert.equal(await tab.read(`document.querySelector('.fparts .on').textContent`), titles[1]);
  assert.equal(await tab.read(`document.querySelector('.fplay').className`), 'fplay off');
  await tab.read(`document.querySelector('[data-row=row3] video').click()`);
  await tab.until(`document.querySelector('.fplay').className === 'fplay'`);
  withoutErrors();
});

test('a spot in the film goes to the Bot with a picture', { skip }, async () => {
  await press('point');
  await tab.read(`(() => {
    const video = document.querySelector('[data-row=row3] video');
    const box = video.getBoundingClientRect();
    const spot = { clientX: box.x + box.width / 2, clientY: box.y + box.height / 4, bubbles: true };
    video.dispatchEvent(new MouseEvent('click', spot));
  })()`);
  await tab.until(`document.activeElement.matches('.fnote input')`);
  await press('send');
  await tab.until(`document.getElementById('toast').textContent.includes('Write what should change')`);
  await tab.send('Input.insertText', { text: 'Make this bigger' });
  await press('send');
  await tab.until(`document.querySelector('.row.me.files img')`);
  const said = await tab.read(`[...document.querySelectorAll('.row.me .msg')].at(-1).innerText`);
  assert.equal(said, `1. ${titles[1]}: Make this bigger`);
  const sent = await tab.read(
    `[...rows.values()].findLast(row => row.b.role === 'user' && row.b.kind === 'message').b.content`,
  );
  assert.match(sent, /50% from the left and 25% from the top/);
  withoutErrors();
});

test('the line under the message box changes when it films', { skip }, async () => {
  const words = () => tab.read(`document.getElementById('filmHow').innerText`);
  assert.equal(await words(), 'Forge films what it builds when there is something to see');
  await tab.read(`document.querySelector('#filmHow button').click()`);
  assert.equal(await words(), 'Forge films what it builds only when I ask');
  await new Promise(resolve => setTimeout(resolve, 200));
  const { bots } = await (await brok.get('/brok/bots')).json();
  assert.equal(bots.find(bot => bot.id === 'forge').films, 'ask');
  await tab.read(`openAgent('brok')`);
  await tab.until(`document.getElementById('filmHow').hidden`);
});

test('a deleted film says so', { skip }, async () => {
  await tab.read(`openAgent('forge')`);
  await tab.until(`document.querySelectorAll('.film').length === 2`);
  await tab.until(`document.querySelector('[data-row=row2]').innerText.includes('was deleted')`);
  withoutErrors();
});
