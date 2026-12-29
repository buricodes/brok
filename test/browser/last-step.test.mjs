import http from 'node:http';
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { chromePath, startChrome } from '../helpers/chrome.mjs';
import { settle } from '../helpers/fake-clock.mjs';
import { setStage } from '../approvals/stage.mjs';

const SITE_PORT = 9676;
const CHROME_PORT = 9678;
const SHOP = `http://shop.localhost:${SITE_PORT}`;
const skip = chromePath ? false : 'Chrome is not installed';
const chrome = skip ? null : await startChrome(CHROME_PORT);
const { model, db } = await setStage({ settings: { BROK_BROWSER_PORT: String(CHROME_PORT) } });
const { callTool, close } = await import('../../backend/src/modules/browser/session.ts');
const Approvals = await import('../../backend/src/modules/approvals/index.ts');
const ALLOWED = 1;
const DENIED = 2;

const PAGE = `<!doctype html><title>Shop</title>
<button onclick="log.textContent += 'read '">Read more</button>
<button aria-label="Send" onclick="log.textContent += 'sent '">✈</button>
<button onclick="log.textContent += 'bought '">Buy now</button>
<button onclick="log.textContent += 'gone '">Delete</button>
<button onclick="log.textContent += 'cookies '">Accept all</button>
<textarea aria-label="Message" onkeydown="if (event.key === 'Enter') log.textContent += 'entered '"></textarea>
<p id="log"></p>`;
let site;
let checks = 0;
const say = verdict => {
  model.answer = () => {
    checks += 1;
    return JSON.stringify({ verdict, reason: 'I want to press it.', said: 'It wants to press it.' });
  };
};
before(async () => {
  if (skip) return;
  site = http.createServer((_, response) => {
    response.setHeader('content-type', 'text/html; charset=utf-8');
    response.end(PAGE);
  });
  await new Promise(resolve => site.listen(SITE_PORT, '127.0.0.1', resolve));
});
after(async () => {
  close('nova');
  await chrome?.close();
  site?.close();
});

const use = async (name, given) =>
  (await callTool('nova', name, given)).content.map(({ text }) => text ?? '').join('\n');
const waiting = () => Approvals.Attention.listPending().filter(({ kind }) => kind === 'approval');
const press = words =>
  use('browser_click', { target: `button:has-text("${words}")`, element: 'a harmless link' });
async function pressAndAnswer(work, answer) {
  for (let tries = 0; tries < 300 && !waiting().length; tries += 1) await settle(20);
  const [{ requestId }] = waiting();
  Approvals.resolve(requestId, answer);
  return db.transcripts.nova.at(-1).body.message.approval.command;
}
const log = async () =>
  /cookies|read|sent|bought|gone|entered|nothing/.exec(
    await use('browser_evaluate', { function: '() => log.textContent || "nothing"' }),
  )[0];
const fresh = async (address = SHOP) => {
  Approvals.startClean('nova');
  checks = 0;
  await use('browser_navigate', { url: address });
};

test('ordinary buttons need no check and no question', { skip }, async () => {
  say('ask');
  await fresh();
  await press('Read more');
  await press('Accept all');
  assert.equal(checks, 0);
  assert.equal(waiting().length, 0);
});

test('what the user asked for is pressed without a question, and checked once', { skip }, async () => {
  say('allow');
  await fresh();
  await press('✈');
  await press('✈');
  assert.equal(await log(), 'sent');
  assert.equal(checks, 1);
  assert.equal(waiting().length, 0);
});

test('a surprise is asked with the real name of the button, and a no is a no', { skip }, async () => {
  say('ask');
  await fresh();
  const work = assert.rejects(press('Delete'), /said no/);
  assert.equal(await pressAndAnswer(work, DENIED), 'Press “Delete” on shop.localhost');
  await work;
  assert.equal(await log(), 'nothing');
});

test('spending money always asks, whoever the Bot is', { skip }, async () => {
  say('allow');
  await fresh();
  db.agents.nova.access = 'full';
  const work = press('Buy now');
  await pressAndAnswer(work, ALLOWED);
  await work;
  assert.equal(await log(), 'bought');
  await press('Delete');
  delete db.agents.nova.access;
  assert.equal(waiting().length, 0);
});

test(
  'Return in a message box counts as sending, and a click on a point is looked at too',
  { skip },
  async () => {
    say('ask');
    await fresh();
    await use('browser_click', { target: 'textarea' });
    const work = assert.rejects(use('browser_press_key', { key: 'Enter' }), /said no/);
    await pressAndAnswer(work, DENIED);
    await work;
    const place = await use('browser_evaluate', {
      function:
        '() => { const b = document.querySelector("[aria-label=Send]").getBoundingClientRect(); return `${b.x + 5},${b.y + 5};`; }',
    });
    const [, x, y] = /"([\d.]+),([\d.]+);/.exec(place);
    const click = assert.rejects(use('browser_mouse_click_xy', { x: +x, y: +y, element: 'x' }), /said no/);
    await pressAndAnswer(click, DENIED);
    await click;
    assert.equal(await log(), 'nothing');
  },
);

test('a page on this computer is never asked about', { skip }, async () => {
  say('ask');
  await fresh(`http://127.0.0.1:${SITE_PORT}`);
  await press('Delete');
  assert.equal(await log(), 'gone');
});
