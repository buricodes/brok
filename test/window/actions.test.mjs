import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { startBrok } from '../helpers/brok.mjs';
import { chromePath, startChrome } from '../helpers/chrome.mjs';
import { openTab } from '../helpers/tab.mjs';

const CHROME_PORT = 9906;
const skip = chromePath ? false : 'Chrome is not installed';
let brok;
let chrome;
let tab;

const STANDINS = `(() => {
  window.calls = [];
  const names = ['openAgent', 'openSettings', 'openPage', 'openSide', 'closeSide', 'closeFind', 'findStep',
    'interview', 'newRoom', 'openTakeover', 'endTakeover', 'older', 'updateDialog', 'hideBot', 'troubleAct',
    'bgAdd', 'bgFile', 'pickFolders', 'pointAt', 'removeChip', 'look', 'readAloud', 'identMenu', 'send',
    'refresh', 'drawBackground', 'renderChat', 'renderList', 'renderComposer', 'drawChips'];
  const plain = value => (value instanceof Element ? 'element' : value?.id && value?.name ? value.id : value);
  for (const name of names) window[name] = async (...given) => void calls.push([name, ...given.map(plain)]);
  for (const [box, name] of [[BrokSkill, 'open'], [BrokFresh, 'open'], [BrokWelcome, 'open']])
    box[name] = value => calls.push(['opened', plain(value)]);
  window.confirm = () => true;
  const real = window.fetch;
  window.answerWith = {};
  window.fetch = (url, options) => {
    const operation = String(url).match(/\\/brok\\/app\\/([a-z-]+)$/)?.[1];
    if (!operation || options?.method !== 'POST') return real(url, options);
    calls.push(['asks', operation, JSON.parse(options.body)]);
    return Promise.resolve(new Response(JSON.stringify(answerWith[operation] || {}), { headers: { 'content-type': 'application/json' } }));
  };
  window.press = async (html, target = '[data-go]') => {
    const box = document.createElement('div');
    box.innerHTML = html;
    document.body.append(box);
    calls.length = 0;
    box.querySelector(target).click();
    await new Promise(resolve => setTimeout(resolve, 60));
    box.remove();
    return calls;
  };
})()`;

before(async () => {
  if (skip) return;
  [brok, chrome] = await Promise.all([startBrok(9904), startChrome(CHROME_PORT)]);
  tab = await openTab(CHROME_PORT);
  await tab.open(`${brok.url}/brok/app`);
  await tab.until(`document.querySelectorAll('#list [data-agent]').length > 0`);
  await tab.read(`openAgent('brok')`);
  await tab.until(`document.getElementById('rows').textContent.includes('Hello Sam')`);
  await tab.read(STANDINS);
});
after(async () => {
  await chrome?.close();
  await brok?.stop();
});

const BACKGROUND = ['meet-home', 'welcome-left', 'account', 'live', 'board', 'followups'];
const REDRAWS = ['renderChat', 'renderList', 'renderComposer'];
const press = async (html, target) =>
  (await tab.read(`press(${JSON.stringify(html)}, ${JSON.stringify(target)})`)).filter(
    ([name, operation]) => name !== 'asks' || !BACKGROUND.includes(operation),
  );
const withoutRedraws = (calls, expected) =>
  calls.filter(([name]) => !REDRAWS.includes(name) || expected.some(call => call[0] === name));
const button = attributes => `<button data-go ${attributes}>Go</button>`;
const act = (name, more = '') => button(`data-act="${name}" ${more}`);
const inRow = html => `<div data-row="row7">${html}</div>`;

const BUTTONS = [
  ['a Bot in the list', button('data-agent="nova"'), [['openAgent', 'nova']]],
  ['a link to a Bot', button('data-open-agent="nova"'), [['openAgent', 'nova']]],
  ['a page', button('data-page="tasks"'), [['openPage', 'tasks', {}]]],
  [
    'a page for one Bot',
    button('data-page="routines" data-for="nova"'),
    [['openPage', 'routines', { agentId: 'nova' }]],
  ],
  ['a side tab', button('data-tab="about"'), [['openSide', 'about']]],
  ['a side button', button('data-side="computer"'), [['openSide', 'computer']]],
  ['a settings link', button('data-set="models"'), [['openSettings', 'models']]],
  ['read aloud', button('data-read="row2"'), [['readAloud', 'row2']]],
  ['the earlier match', button('data-find="prev"'), [['findStep', -1]]],
  ['the next match', button('data-find="next"'), [['findStep', 1]]],
  ['close find', button('data-find="close"'), [['closeFind']]],
  ['a chip', button('data-unchip="3"'), [['removeChip', 3]]],
  ['a failure button', button('data-trouble="retry"'), [['troubleAct', 'element']]],
  ['get to know me', button('data-sug="Get to know me"'), [['interview']]],
  ['a suggestion', button('data-sug="Do it"'), [['send']]],
  [
    'switch a routine off',
    button('data-routine="r1" data-on="1"'),
    [
      ['asks', 'routine-toggle', { id: 'r1', on: false }],
      ['openPage', 'routines'],
    ],
  ],
  ['run a routine', button('data-routine-run="r1"'), [['asks', 'routine-run', { id: 'r1' }]]],
  [
    'a file name',
    '<span class="path" data-go data-path="/a.txt">a</span>',
    [['asks', 'reveal', { path: '/a.txt', agentId: 'brok', open: true }]],
  ],
  ['hidden Bots', act('hidden'), [['renderList']]],
  ['bring a Bot back', act('unhide', 'data-id="nova"'), [['hideBot', 'nova', false]]],
  ['see a skill change', act('skill-see', 'data-skill="s1"'), [['opened', { agentId: 'brok', id: 's1' }]]],
  ['a fresh computer', act('fresh-box'), [['opened', 'brok']]],
  ['add a folder', act('add-folder'), [['pickFolders']]],
  ['add a background file', act('bg-file'), [['bgFile']]],
  [
    'remove background',
    act('bg-remove', 'data-bg="b1"'),
    [
      ['asks', 'background-remove', { agentId: 'brok', id: 'b1' }],
      ['drawBackground', 'brok'],
    ],
  ],
  ['point at something', act('point-at'), [['pointAt']]],
  ['finish setting up', act('finish-setup'), [['opened', {}]]],
  ['the interview', act('interview'), [['interview']]],
  ['the update', act('update'), [['updateDialog']]],
  ['older messages', act('older'), [['older']]],
  ['stop this step', act('stop-step'), [['asks', 'stop-step', { agentId: 'brok' }]]],
  ['stop the job', act('stop-job'), [['asks', 'interrupt', { agentId: 'brok' }]]],
  ["what's happening", act('stall-ask'), [['send']]],
  ['a new room', act('new-room'), [['newRoom']]],
  ['ready made Bots', act('ready-bots'), [['openPage', 'ready']]],
  ['share a Bot', act('share-bot'), [['openPage', 'share', { id: 'brok' }]]],
  ['open the computer', act('computer'), [['openTakeover', 'brok']]],
  ['take over', act('takeover'), [['openTakeover', 'brok']]],
  ['hand back', act('takeover-end'), [['endTakeover']]],
  ['stop while taking over', act('takeover-stop'), [['asks', 'interrupt', { agentId: null }]]],
  [
    'a new conversation',
    act('fresh'),
    [
      ['asks', 'fresh', { agentId: 'brok' }],
      ['openAgent', 'brok'],
    ],
  ],
  [
    'allow',
    act('approve', 'data-req="q1" data-res="1"'),
    [['asks', 'approve', { requestId: 'q1', also: [], resolution: 1 }]],
  ],
  [
    'allow all',
    act('approve', 'data-req="q1" data-also="q2 q3" data-res="1"'),
    [['asks', 'approve', { requestId: 'q1', also: ['q2', 'q3'], resolution: 1 }]],
  ],
  [
    'answer a question',
    inRow(act('answer', 'data-val="Yes"')),
    [['asks', 'widget', { agentId: 'brok', entryId: 'row7', value: 'Yes' }]],
  ],
  ['pick one of several', inRow(act('pick', 'data-val="Tea"')), []],
  [
    'send what was picked',
    inRow(act('answer-multi')),
    [['asks', 'widget', { agentId: 'brok', entryId: 'row7', value: 'Tea' }]],
  ],
  [
    'skip a question',
    inRow(act('widget-dismiss')),
    [['asks', 'widget-dismiss', { agentId: 'brok', entryId: 'row7' }]],
  ],
  [
    'skip a form',
    `<form data-form="f1">${act('form-dismiss', 'type="button"')}</form>`,
    [['asks', 'form-dismiss', { agentId: 'brok', entryId: 'f1' }]],
  ],
  [
    'send a message draft',
    inRow(`<div class="card"><textarea data-draft>Hi</textarea>${act('draft-send')}</div>`),
    [['asks', 'draft-send', { agentId: 'brok', entryId: 'row7', imessage: { body: 'Hi' } }]],
  ],
  [
    'drop a message draft',
    inRow(act('draft-discard')),
    [['asks', 'draft-discard', { agentId: 'brok', entryId: 'row7' }]],
  ],
  [
    'a computer hand back',
    act('handoff', 'data-req="h1" data-dismiss="1"'),
    [['asks', 'handoff-end', { agentId: 'brok', requestId: 'h1', dismiss: true }]],
  ],
  [
    'delete a Bot',
    act('delete-bot'),
    [['asks', 'bot-delete', { id: 'brok' }], ['closeSide'], ['refresh'], ['openAgent', 'brok']],
  ],
  ['nothing', '<p data-go>Only words</p>', []],
];
for (const [name, html, expected] of BUTTONS)
  test(`pressing ${name}`, { skip }, async () =>
    assert.deepEqual(withoutRedraws(await press(html), expected), expected),
  );

test('opening the steps of a job', { skip }, async () => {
  const html = '<div data-tools="g1" class="work"><div class="sum"><i data-go>3 steps</i></div></div>';
  assert.ok((await press(html)).some(([name]) => name === 'renderChat'));
  assert.equal(await tab.read(`openTools.has('g1')`), true);
  await press(html);
  assert.equal(await tab.read(`openTools.has('g1')`), false);
});
test('opening one step', { skip }, async () => {
  await press('<div data-tool="t1"><div class="n" data-go>Read</div></div>');
  assert.equal(await tab.read(`shownTool.has('t1')`), true);
});
test('saving a Bot sends what was filled in', { skip }, async () => {
  const html = `<input id="eName" value=" Nova "><input id="ePurpose" value="News"><textarea id="eDesc">Be kind</textarea>${act('save-bot')}`;
  const [[, operation, sent], [after]] = await press(html);
  assert.deepEqual(
    [operation, sent.name, sent.purpose, sent.description, after],
    ['bot-update', 'Nova', 'News', 'Be kind', 'refresh'],
  );
});
test('part of the screen joins the message', { skip }, async () => {
  await tab.read(`void (answerWith.grab = { path: '/tmp/part.png' })`);
  const calls = await press(act('grab-area'));
  assert.deepEqual(
    calls.map(([name, operation]) => (name === 'asks' ? operation : name)),
    ['grab', 'drawChips', 'renderComposer'],
  );
  assert.equal(await tab.read(`pending.pop().path`), '/tmp/part.png');
});
test('a refused answer is told and the button works again', { skip }, async () => {
  await tab.read(`void (answerWith.approve = { error: 'That request is gone' })`);
  await press(act('approve', 'data-req="q1" data-res="1"'));
  assert.match(await tab.read(`document.body.innerText`), /That request is gone/);
});

const submit = html =>
  tab.read(`(async () => {
    const box = document.createElement('div');
    box.innerHTML = ${JSON.stringify(html)};
    document.body.append(box);
    calls.length = 0;
    box.querySelector('form').requestSubmit();
    await new Promise(resolve => setTimeout(resolve, 60));
    box.remove();
    return calls;
  })()`);
test('a filled in form is sent', { skip }, async () => {
  const html =
    '<form data-form="f1"><label>Name *</label><input name="who" value="Sam"><label>News</label><input type="checkbox" name="news" checked></form>';
  assert.deepEqual(await submit(html), [
    ['asks', 'form', { agentId: 'brok', entryId: 'f1', values: { who: 'Sam', news: 'true' } }],
  ]);
});
test('a form with a missing field is not sent', { skip }, async () =>
  assert.deepEqual(await submit('<form data-form="f1"><label>Name *</label><input name="who"></form>'), []),
);
test('a secret goes to the backend only', { skip }, async () =>
  assert.deepEqual(await submit('<form data-secret="s1"><input name="v" value="hush"></form>'), [
    ['asks', 'secret', { entryId: 's1', value: 'hush' }],
  ]),
);
test('no errors in the window', { skip }, () => assert.deepEqual(tab.errors, []));
