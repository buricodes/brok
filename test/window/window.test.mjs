import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { startBrok } from '../helpers/brok.mjs';
import { chromePath, startChrome } from '../helpers/chrome.mjs';
import { openTab } from '../helpers/tab.mjs';

const CHROME_PORT = 9872;
const skip = chromePath ? false : 'Chrome is not installed';
let brok;
let chrome;
let tab;

before(async () => {
  if (skip) return;
  [brok, chrome] = await Promise.all([startBrok(9870), startChrome(CHROME_PORT)]);
  tab = await openTab(CHROME_PORT);
  await tab.open(`${brok.url}/brok/app`);
  await tab.until(`document.querySelectorAll('#list [data-agent]').length > 0`);
});
after(async () => {
  await chrome?.close();
  await brok?.stop();
});

const withoutErrors = () => assert.deepEqual(tab.errors.splice(0), []);

test('a chat shows its messages', { skip }, async () => {
  await tab.read(`openAgent('brok')`);
  await tab.until(`document.getElementById('rows').textContent.includes('Hello Sam')`);
  assert.equal(await tab.read(`document.querySelector('#rows strong, #rows b')?.textContent`), 'Sam');
  withoutErrors();
});

for (const name of ['tasks', 'routines', 'inbox', 'meeting', 'pages', 'library', 'day', 'brain'])
  test(`the page ${name} opens`, { skip }, async () => {
    await tab.read(`void openPage('${name}')`);
    await tab.until(`view === '${name}'`);
    await new Promise(resolve => setTimeout(resolve, 300));
    withoutErrors();
  });

const SETTINGS = ['general', 'models', 'keys', 'bots', 'usage', 'voice', 'mac', 'plugins', 'backup'];
for (const name of SETTINGS)
  test(`the settings page ${name} opens`, { skip }, async () => {
    await tab.read(`void openSettings('${name}')`);
    await tab.until(`document.getElementById('modal').textContent.length > 200`);
    await new Promise(resolve => setTimeout(resolve, 300));
    withoutErrors();
    await tab.read(`closeModal()`);
  });

test('what somebody types stays when they look at another chat', { skip }, async () => {
  await tab.read(`openAgent('nova')`);
  await tab.read(
    `(() => { const box = $('input'); box.value = 'half a thought'; box.dispatchEvent(new Event('input', { bubbles: true })); })()`,
  );
  await tab.read(`openAgent('brok')`);
  await tab.read(`openAgent('nova')`);
  assert.equal(await tab.read(`$('input').value`), 'half a thought');
  withoutErrors();
});
