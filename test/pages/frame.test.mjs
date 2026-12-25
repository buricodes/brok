import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromePath, startChrome } from '../helpers/chrome.mjs';
import { openTab } from '../helpers/tab.mjs';

const CHROME_PORT = 9886;
const skip = chromePath ? false : 'Chrome is not installed';
const SCRIPT =
  process.env.BROK_PAGE_SCRIPT || new URL('../../backend/public/web/pageframe.js', import.meta.url).pathname;
const GIVEN = {
  key: 'pg_a',
  data: { plans: { value: ['tea'], at: 5 }, broken: { value: null, at: 0, error: 'No answer' } },
  state: { ticked: true },
};
const PAGE = `<!doctype html><meta charset="utf-8"><body style="margin:0">
<h1 id="title" style="margin:0;height:40px">The  week</h1>
<p style="margin:0;height:30px">One</p><p style="margin:0;height:30px">Two <b>bold</b></p>
<a href="https://shop.example/x">Shop</a><a href="#title">Up</a><div style="height:3000px"></div>`;
const START = `
  window.told = [];
  window.__brok = ${JSON.stringify(GIVEN)};
  window.addEventListener('message', event => event.data === 'x');
`;
let chrome;
let tab;

const told = type => tab.read(`told.filter(({ type }) => type === '${type}')`);
const tell = message =>
  tab.read(`line.postMessage(${JSON.stringify(message)}); new Promise(done => setTimeout(done, 60))`);
const press = (x, y) =>
  tab.read(`(() => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, composed: true });
    document.elementFromPoint(${x}, ${y}).dispatchEvent(event);
    return event.defaultPrevented;
  })()`);

before(async () => {
  if (skip) return;
  chrome = await startChrome(CHROME_PORT);
  tab = await openTab(CHROME_PORT);
  await tab.open(`data:text/html,${encodeURIComponent(PAGE)}`);
  await tab.read(`${START}; (() => {
    const script = document.createElement('script');
    script.textContent = ${JSON.stringify(fs.readFileSync(SCRIPT, 'utf8'))};
    document.body.append(script);
  })(); 1`);
});
after(() => chrome?.close());

test('the page gets its tools, but not what Brok handed over', { skip }, async () => {
  assert.equal(await tab.read(`typeof window.__brok`), 'undefined');
  assert.equal(await tab.read(`document.querySelectorAll('script').length`), 0);
  assert.equal(await tab.read(`typeof RTCPeerConnection`), 'undefined');
  assert.deepEqual(
    await tab.read(`[brok.data('plans'), brok.at('plans'), brok.error('broken'), brok.at('none')]`),
    [['tea'], 5, 'No answer', 0],
  );
  assert.deepEqual(await tab.read(`[brok.load('ticked', false), brok.load('other', 3)]`), [true, 3]);
  await tab.read(`brok.data = 1; brok.data('plans').push('x'); 1`);
  assert.deepEqual(await tab.read(`brok.data('plans')`), ['tea']);
});

test('nothing is said before Brok itself has opened the line', { skip }, async () => {
  await tab.read(`brok.save('done', { a: 1 }); brok.ask('Do it'); brok.refresh(); 1`);
  await tab.read(`(() => {
    const open = key => {
      const { port1, port2 } = new MessageChannel();
      port1.onmessage = ({ data }) => told.push(data);
      window.postMessage({ brok: key }, '*', [port2]);
      return port1;
    };
    open('pg_other');
    window.line = open('pg_a');
    return new Promise(done => setTimeout(done, 100));
  })()`);
  assert.deepEqual(await tab.read(`told`), [
    { type: 'save', key: 'done', value: { a: 1 } },
    { type: 'ask', text: 'Do it' },
    { type: 'refresh' },
  ]);
});

test('fresh readings reach the page, and its mistakes reach Brok', { skip }, async () => {
  await tab.read(`window.seen = []; brok.onData(read => seen.push(read('plans')));
    brok.onData(() => { throw new Error('no plans'); }); brok.onData('x'); 1`);
  await tell({ type: 'data', data: { plans: { value: ['soup'], at: 9 } } });
  assert.deepEqual(await tab.read(`seen`), [['tea'], ['soup']]);
  const problems = await told('error');
  assert.equal(problems.length, 2);
  assert.match(problems[0].text, /no plans/);
});

test('links are handed to Brok instead of opened', { skip }, async () => {
  assert.equal(await tab.read(`document.links[0].click(); location.protocol`), 'data:');
  assert.deepEqual(await told('link'), [{ type: 'link', url: 'https://shop.example/x' }]);
});

test('while commenting, a click picks a place and does nothing else', { skip }, async () => {
  await tab.read(`window.clicks = 0; document.body.addEventListener('click', () => clicks++); 1`);
  await tell({ type: 'mode', on: true });
  assert.equal(await tab.read(`document.documentElement.style.cursor`), 'crosshair');
  assert.equal(await press(20, 80), true);
  await press(20, 10);
  await tell({ type: 'pin', no: 1 });
  await tell({ type: 'pins', keep: [1] });
  const picks = await told('pick');
  assert.deepEqual(
    picks.map(({ path, text, tag }) => [path, text, tag]),
    [
      ['p:2', 'Two bold', 'p'],
      ['#title', 'The week', 'h1'],
    ],
  );
  assert.deepEqual([picks[1].box.x, picks[1].box.y, picks[1].box.h], [0, 0, 40]);
  await tell({ type: 'mode', on: false });
  await press(20, 80);
  assert.equal(await tab.read(`clicks`), 1);
  assert.equal((await told('pick')).length, 2);
});

test('Brok can scroll it, and hears where it is', { skip }, async () => {
  await tell({ type: 'top', y: 500 });
  await tab.until(`told.some(({ type, y }) => type === 'scroll' && y === 500)`);
  assert.deepEqual(tab.errors, []);
});
