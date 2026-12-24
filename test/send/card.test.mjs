import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { chromePath, startChrome } from '../helpers/chrome.mjs';
import { chatRow } from '../helpers/sandbox.mjs';
import { openTab } from '../helpers/tab.mjs';

const CHROME_PORT = 9952;
const REAL_BROK = 'http://127.0.0.1:8799';
const PICTURES = process.env.BROK_TEST_PICTURES;
const skip = chromePath ? false : 'Chrome is not installed';
const FAKE = fileURLToPath(new URL('../helpers/fake-claude.mjs', import.meta.url));
const page = name => new URL(`../../mascot/${name}`, import.meta.url).href;
const BOTS = [
  { id: 'brok', name: 'Brok', main: true, shape: '', color: '' },
  { id: 'nova', name: 'Nova', shape: 'cloud', color: 'violet' },
  { id: 'pip', name: 'Pip', shape: 'star', color: 'orange', paused: true },
  { id: 'max', name: 'Max', shape: 'clover', color: 'blue', busy: true },
];
const OFFER = {
  id: 'one',
  kind: 'text',
  text: 'The bakers who sell out by nine all do the same thing. They let people order the evening before.',
  name: '',
  from: { app: 'Safari', what: 'How a small bakery sells out by nine' },
  pictures: [],
  ask: ['Sum it up', 'Is this true?', 'Save the idea'],
  bots: BOTS,
  pick: 'nova',
};
const LONG = 'Bartholomew the very thorough researcher';
const CROWD = Array.from({ length: 23 }, (_, n) => ({ id: `b${n}`, name: n ? `Bot ${n}` : LONG }));
const STAND_IN = `
  window.did = [];
  window.anywhere = { on: fn => (window.show = fn), send: (what, data) => window.did.push([what, data]) };
  window.heard = {};
  window.mascot = new Proxy({}, { get: (_, name) => (...given) => {
    if (/^on[A-Z]/.test(name)) window.heard[name] = given[0];
    else if (name === 'dropped') window.did.push(['dropped', given[0]]);
    return name === 'pathOf' ? '/files/loaf.jpg' : Promise.resolve(null);
  } });
`;
let brok;
let chrome;
let card;
let notch;

const picture = async (tab, name) => {
  if (!PICTURES) return;
  const { data } = await tab.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(`${PICTURES}/${name}.png`, Buffer.from(data, 'base64'));
};
const size = (tab, width, height) =>
  tab.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: false });
const show = (offer = {}, more = {}) =>
  card.read(
    `did.length = 0; show(${JSON.stringify({ kind: 'card', view: 1, at: { x: 60, y: 60 }, offer: { ...OFFER, ...offer }, ...more })})`,
  );
const did = tab => tab.read(`JSON.parse(JSON.stringify(did))`);
const rest = ms => new Promise(resolve => setTimeout(resolve, ms));

before(async () => {
  if (skip) return;
  const database = structuredClone(TEAM);
  const from = {
    app: 'Safari',
    title: 'How a small bakery sells out by nine',
    url: 'https://bakery.example/',
  };
  const sent = (kind, more) => ({
    kind: 'message',
    role: 'user',
    content: 'x',
    sent: { kind, from, ...more },
  });
  database.transcripts.nova = [
    chatRow('row1', sent('text', { text: OFFER.text, words: 'Is this true?' })),
    chatRow('row2', { kind: 'message', role: 'assistant', content: 'Mostly true.' }),
    chatRow(
      'row3',
      sent('link', { link: 'https://bakery.example/<b>', name: 'What <b>people</b> pay', words: '' }),
    ),
  ];
  [brok, chrome] = await Promise.all([
    startBrok(9950, database, { BROK_CLAUDE: FAKE }),
    startChrome(CHROME_PORT),
  ]);
  const setup = { before: STAND_IN, redirect: { from: REAL_BROK, to: brok.url } };
  [card, notch] = await Promise.all([openTab(CHROME_PORT, setup), openTab(CHROME_PORT, setup)]);
  await Promise.all([size(card, 400, 560), size(notch, 1000, 460)]);
  await Promise.all([card.open(page('anywhere.html')), notch.open(page('index.html'))]);
  await card.until(`window.BrokFaces && window.CtxMenu && window.show`);
  await notch.until(`window.BrokFaces && typeof D === 'object' `);
  await notch.read(`Object.assign(D, { main: 'brok', bots: ${JSON.stringify(BOTS)} }); render()`);
});
after(async () => {
  await chrome?.close();
  await brok?.stop();
});

test('the menu starts with Send to a Bot', { skip }, async () => {
  await card.send('Page.bringToFront');
  await card.read(
    `show({ kind: 'menu', view: 1, at: { x: 60, y: 60 }, app: 'Safari', text: 'Hello', some: true })`,
  );
  assert.match(await card.read(`document.body.innerText`), /Send to a Bot\s+Write it better/);
  await card.read(`CtxMenu.close()`);
});

test('the card fits, and choosing a Bot changes the words', { skip }, async () => {
  await show();
  await rest(500);
  await picture(card, 'card-text');
  assert.equal(await card.read(`document.querySelector('.sendcard h1').textContent`), 'Send toNova');
  assert.equal(await card.read(`document.activeElement.id`), 'words');
  await card.read(`document.querySelector('[data-bot="pip"]').click()`);
  assert.equal(await card.read(`document.querySelector('.go').textContent`), 'Wake and send');
  assert.match(await card.read(`words.placeholder`), /What should Pip do/);
  await card.read(`document.querySelector('[data-bot="max"]').click()`);
  assert.match(await card.read(`document.querySelector('.ft small').textContent`), /current step ends/);
  await card.read(`document.querySelectorAll('[data-say]')[1].click()`);
  assert.equal(await card.read(`words.value`), 'Is this true?');
});

test('Return sends it once, and a failure keeps the words', { skip }, async () => {
  await show();
  await card.read(`words.value = 'Sum it up'; words.form.requestSubmit(); words.form.requestSubmit()`);
  await card.until(`did.some(([what]) => what === 'sendGo')`);
  assert.deepEqual(
    (await did(card)).filter(([what]) => what === 'sendGo'),
    [['sendGo', { botId: 'nova', words: 'Sum it up' }]],
  );
  await card.read(`show({ kind: 'fault', text: 'Brok is not answering right now.' })`);
  await rest(200);
  await picture(card, 'card-fault');
  assert.equal(await card.read(`words.value`), 'Sum it up');
  assert.match(await card.read(`document.querySelector('.bad').textContent`), /not answering/);
  assert.equal(await card.read(`getComputedStyle(words).opacity`), '1');
});

test('clicking away keeps typed words, Escape closes', { skip }, async () => {
  await show();
  await card.read(`words.value = 'half a thou'; show({ kind: 'blur' })`);
  assert.ok(await card.read(`!!document.querySelector('.sendcard')`));
  await card.read(`words.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
  assert.deepEqual((await did(card)).at(-1)[0], 'sendClose');
  await show();
  await card.read(`show({ kind: 'blur' })`);
  assert.deepEqual((await did(card)).at(-1)[0], 'sendClose');
});

test('many Bots, long names and long text stay inside the card', { skip }, async () => {
  await show({
    kind: 'files',
    name: 'Quarterly_overview_final_v12_with_every_change_from_the_whole_team.pdf',
    from: { app: '', what: 'https://bakery.example/a/very/long/address/that/never/ends/at/all/really.html' },
    bots: CROWD,
    pick: 'b0',
  });
  await rest(500);
  await picture(card, 'card-many');
  const over = `[...document.querySelectorAll('.sendcard, .sendcard *')].filter(e => { const r = e.getBoundingClientRect(); return !e.closest('svg') && !e.closest('.bots') && r.width && (r.right > innerWidth || r.bottom > innerHeight); }).map(e => e.className)`;
  assert.deepEqual(await card.read(over), []);
  assert.deepEqual(card.errors, []);
});

test('the pill says who has it and opens the chat', { skip }, async () => {
  await card.read(
    `did.length = 0; show({ kind: 'sent', view: 2, at: { x: 60, y: 60 }, bot: ${JSON.stringify(BOTS[1])}, messageId: 'm1' })`,
  );
  await rest(600);
  await picture(card, 'card-sent');
  assert.match(await card.read(`document.querySelector('.pill').textContent`), /Nova has it/);
  await card.read(`document.querySelector('.pill button').click()`);
  assert.deepEqual((await did(card)).at(-1), ['sendOpen', { botId: 'nova', messageId: 'm1' }]);
});

const sendEvent = (type, x, y) => `(() => {
  const t = new DataTransfer();
  t.items.add(new File(['x'], 'loaf.jpg', { type: 'image/jpeg' }));
  const event = new DragEvent('${type}', { clientX: ${x}, clientY: ${y}, bubbles: true, cancelable: true, dataTransfer: t });
  document.body.dispatchEvent(event);
  return event.defaultPrevented;
})()`;

test('the notch takes a drop only while it is open for one', { skip }, async () => {
  await notch.send('Page.bringToFront');
  await rest(300);
  assert.equal(await notch.read(sendEvent('dragover', 500, 60)), false);
  await notch.read(`heard.onSendView({ mode: 'drop' })`);
  await rest(700);
  const spot = await notch.read(
    `(() => { const r = document.querySelector('[data-give="nova"]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + 40 }; })()`,
  );
  assert.equal(await notch.read(sendEvent('dragover', spot.x, spot.y)), true);
  await rest(400);
  await picture(notch, 'notch-drop');
  assert.equal(await notch.read(`document.querySelector('.give h2').textContent`), 'Give it to Nova');
  await notch.read(sendEvent('drop', spot.x, spot.y));
  await notch.until(`did.some(([what]) => what === 'dropped')`);
  const [[, given]] = await did(notch);
  assert.equal(given.botId, 'nova');
  assert.deepEqual(given.paths, ['/files/loaf.jpg']);
});

test('the notch grows for the card, says who has it, then closes', { skip }, async () => {
  await notch.read(`heard.onSendView({ mode: 'card', height: 300 })`);
  await rest(600);
  assert.equal(await notch.read(`Math.round(notch.getBoundingClientRect().height)`), 330);
  await notch.read(`heard.onSendView({ mode: 'dropEnd' })`);
  assert.equal(await notch.read(`viewName()`), 'send', 'the end of the drag does not close the card');
  await notch.read(`heard.onSendView({ mode: 'sent', bot: D.bots[1] })`);
  await rest(600);
  await picture(notch, 'notch-sent');
  await notch.read(`heard.onSendView(null)`);
  assert.equal(await notch.read(`viewName()`), 'closed');
});

test('an answer is shown, not spoken', { skip }, async () => {
  await notch.read(
    `alertNow = { kind: 'answer', botId: 'nova', title: 'Nova answered', about: 'You sent “The bakers who sell out by nine”', message: '**Mostly true.** Ordering ahead cuts waste, but the shops in the article also bake less.' }; render()`,
  );
  await rest(700);
  await picture(notch, 'notch-answer');
  assert.match(
    await notch.read(`content.innerText`),
    /Nova answered[\s\S]*Mostly true\. Ordering[\s\S]*Open chat\s+Copy\s+Later/,
  );
  await notch.read(`act('alert-copy', {})`);
  assert.deepEqual(notch.errors, []);
});

test('the chat shows what was sent and where it came from', { skip }, async () => {
  const chat = await openTab(CHROME_PORT);
  await size(chat, 1100, 700);
  await chat.open(`${brok.url}/brok/app`);
  await chat.until(
    `typeof openAgent === 'function' && typeof agents !== 'undefined' || document.querySelector('[data-agent]')`,
  );
  await chat.read(`openAgent('nova')`);
  await chat.until(`document.querySelectorAll('.sent-from').length === 2`);
  await chat.until(`document.querySelector('.setup')`);
  await chat.read(`closeModal()`);
  await rest(600);
  await picture(chat, 'chat');
  assert.equal(await chat.read(`document.querySelector('.sent-link').textContent`), 'What <b>people</b> pay');
  assert.deepEqual(chat.errors, []);
});
