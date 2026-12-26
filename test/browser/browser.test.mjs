import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { chromePath, startChrome } from '../helpers/chrome.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';

const SITE_PORT = 9672;
const CHROME_PORT = 9674;
const SITE = `http://127.0.0.1:${SITE_PORT}`;
const skip = chromePath ? false : 'Chrome is not installed';
const box = useSandbox({ BROK_BROWSER_PORT: String(CHROME_PORT) });
box.writeDatabase({
  agents: {
    nova: { id: 'nova', name: 'Nova', kind: 1 },
    careful: { id: 'careful', name: 'Careful', kind: 1, blockedTools: ['mcp__browser__browser_click'] },
  },
  settings: {},
});
const { callTool, close, listTools } = await import('../../backend/src/modules/browser/session.ts');
const { decide } = await import('../../backend/src/modules/approvals/index.ts');

const PAGES = {
  '/': `<title>Order</title><label>Name <input id="who"></label><label>Town <input id="town"></label>
    <button onclick="done.textContent = who.value + ' from ' + town.value">Save</button><p id="done"></p>
    <a href="/next">Next page</a>`,
  '/next':
    '<title>Next</title><button onclick="sent.textContent = 1">Delete it all</button><p id="sent"></p><button>Other</button><button>More</button>',
  '/long': `<title>Long</title>${'<p>One more line of a very long page</p>'.repeat(600)}`,
};
let site;
let chrome;
before(async () => {
  if (skip) return;
  site = http.createServer(({ url }, response) => {
    response.setHeader('content-type', 'text/html');
    response.end(`<!doctype html>${PAGES[url] ?? ''}`);
  });
  await new Promise(resolve => site.listen(SITE_PORT, '127.0.0.1', resolve));
  chrome = await startChrome(CHROME_PORT);
});
after(async () => {
  close('nova');
  await chrome?.close();
  site?.close();
});

const textOf = ({ content }) => content.map(({ text }) => text ?? '').join('\n');
const use = async (name, given, bot = 'nova') => textOf(await callTool(bot, name, given));
const refOf = (page, words) => new RegExp(`${words}[^\\n]*\\[ref=(\\w+)\\]`).exec(page)[1];
const step = (tool, given) => ({ tool, arguments: given });
const filesLeft = () =>
  fs
    .readdirSync(path.join(box.folder, 'bots/nova'), { recursive: true })
    .filter(name => String(name).endsWith('.yml'));

test('the tools are known without a computer, and none runs code outside the page', async () => {
  const names = (await listTools()).map(({ name }) => name);
  assert.ok(names.includes('browser_click') && names.includes('browser_steps'));
  assert.ok(!names.some(name => name.includes('run_code')));
  assert.equal(await callTool('nova', 'browser_run_code_unsafe', {}), null);
});

test('a page answers with what is on it, and leaves no file behind', { skip }, async () => {
  const page = await use('browser_navigate', { url: SITE });
  assert.match(page, /textbox "Name" \[ref=/);
  assert.deepEqual(filesLeft(), []);
});

test('a page is saved as a PDF in the folder of the Bot, never over a hidden file', { skip }, async () => {
  const folder = path.join(box.folder, 'bots/nova');
  await use('browser_navigate', { url: SITE });
  await use('browser_pdf_save', { filename: 'order.pdf' });
  assert.equal(fs.readFileSync(path.join(folder, 'order.pdf')).subarray(0, 5).toString(), '%PDF-');
  for (const filename of ['.secrets.env', './.claude/settings.json', `${folder}/.mcp.json`]) {
    await assert.rejects(use('browser_pdf_save', { filename }), /without a dot in front/);
    await assert.rejects(use('browser_take_screenshot', { filename }), /without a dot in front/);
  }
  assert.ok(!fs.existsSync(path.join(folder, '.secrets.env')));
});

test('a very long page stays a link to a file the Bot can read', { skip }, async () => {
  const page = await use('browser_navigate', { url: `${SITE}/long` });
  assert.match(page, /\[Snapshot\]\(/);
  assert.equal(filesLeft().length, 1);
});

test('several steps run in one call and answer with the last page', { skip }, async () => {
  const page = await use('browser_navigate', { url: SITE });
  const after = await use('browser_steps', {
    steps: [
      step('browser_type', { target: refOf(page, 'textbox "Name"'), text: 'Ines' }),
      step('mcp__browser__browser_type', { target: refOf(page, 'textbox "Town"'), text: 'Porto' }),
      step('browser_click', { target: refOf(page, 'button "Save"') }),
    ],
  });
  assert.match(after, /Ines from Porto/);
});

test('it stops when the page is another one, so nothing wrong is pressed', { skip }, async () => {
  const page = await use('browser_navigate', { url: SITE });
  const after = await use('browser_steps', {
    steps: [
      step('browser_click', { target: refOf(page, 'link "Next page"') }),
      step('browser_click', { target: refOf(page, 'button "Save"') }),
    ],
  });
  assert.match(after, /1 of 2 steps are done\. Then the page changed/);
  assert.match(after, /Delete it all/);
  assert.match(await use('browser_evaluate', { function: '() => "sent:" + sent.textContent' }), /"sent:"/);
});

test('a step that fails ends it and says which one', { skip }, async () => {
  await use('browser_navigate', { url: SITE });
  const after = await use('browser_steps', {
    steps: [
      step('browser_wait_for', { time: 0.1 }),
      step('browser_wait_for', {}),
      step('browser_wait_for', { time: 1 }),
    ],
  });
  assert.match(after, /1 of 3 steps are done\. Step 2, browser_wait_for, did not work/);
});

test('what may not be done alone may not be done in steps either', async () => {
  const steps = (...list) => ({ steps: list });
  await assert.rejects(
    use('browser_steps', steps(step('browser_evaluate', {}))),
    /cannot be one of the steps/,
  );
  await assert.rejects(use('browser_steps', {}), /as a list/);
  const click = steps(step('browser_click', { target: 'e1' }));
  await assert.rejects(use('browser_steps', click, 'careful'), /switched browser_click off/);
  const { db } = await import('../../backend/src/lib/store.ts');
  db.settings.blockedSites = [{ host: 'bad.example', at: 1 }];
  const visit = steps(step('browser_navigate', { url: 'https://bad.example/' }));
  const decision = await decide('nova', 'mcp__browser__browser_steps', visit);
  assert.equal(decision.behavior, 'deny');
  assert.equal((await decide('nova', 'mcp__browser__browser_steps', click)).behavior, 'allow');
});
