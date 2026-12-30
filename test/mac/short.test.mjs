import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { fakeHands } from '../helpers/fake-hands.mjs';
import { startFakeNotch } from '../helpers/fake-notch.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';

const NOTCH_PORT = 9763;
const sandbox = useSandbox({ BROK_NOTCH_URL: `http://127.0.0.1:${NOTCH_PORT}` });
sandbox.writeConfig({ agentMode: 'claude', boxes: false });
sandbox.writeDatabase({
  agents: { brok: { id: 'brok', name: 'Brok', kind: 1 } },
  settings: { mainAgentId: 'brok' },
  transcripts: { brok: [] },
});
const { controlNamedIn, shortCommandIn } = await import('../../shared/shortCommands.ts');
const Mac = await import('../../backend/src/modules/mac/index.ts');
const { noteLastJob } = await import('../../backend/src/modules/mac/job/lastJob.ts');
const onMac = { skip: process.platform === 'darwin' ? false : 'Only on a Mac' };

let notch;
let hands;
const acts = () => hands.asked.filter(([op]) => op === 'act').map(([, step]) => step);
const control = (n, role, label, more) => ({ n, role, label, x: 50, y: 10 * n, w: 20, h: 20, ...more });

before(async () => {
  notch = await startFakeNotch(NOTCH_PORT, sandbox.folder);
  notch.answers['/hands'] = given => hands.answer(given);
});
beforeEach(() => {
  hands = fakeHands();
});
after(() => notch.stop());

test('only a whole short command counts', () => {
  const cases = {
    down: [
      'Down.',
      'scroll down',
      'Scroll down a bit more, please.',
      'a little lower',
      'Hey Brok, page down',
    ],
    up: ['up', 'Go up again', 'scroll up'],
    next: ['Next.', 'the next one', 'go to the next page', 'Okay, next slide'],
    previous: ['previous', 'the previous picture'],
    back: ['Go back.', 'back', 'go back please'],
    forward: ['go forward'],
    more: ['more', 'A little more.', 'keep going'],
    top: ['scroll to the top', 'back to the top', 'go to the top of the page'],
    bottom: ['Scroll down to the bottom.', 'to the end'],
    newTab: ['open a new tab', 'new tab please'],
    nextTab: ['next tab', 'switch to the next tab'],
    previousTab: ['previous tab'],
    reopenTab: ['reopen the last tab', 'reopen closed tab'],
    zoomIn: ['zoom in', 'zoom in a bit more'],
    zoomOut: ['zoom out'],
    zoomReset: ['reset the zoom'],
  };
  for (const [command, all] of Object.entries(cases))
    for (const said of all) assert.equal(shortCommandIn(said), command, said);
  for (const said of [
    '',
    'next week remind me to call',
    'go back to Gmail',
    'what is next',
    'write down milk',
    'do not scroll down',
    'turn it up and down',
    'forward this to Dana',
    'forward',
    'please',
    'open a new tab and search for shoes',
    'put it at the top',
    'more milk',
  ])
    assert.equal(shortCommandIn(said), null, said);
});

test('down scrolls most of a window, without any thinking', onMac, async () => {
  assert.equal(await Mac.runShort('Scroll down'), true);
  const [step] = acts();
  assert.deepEqual([step.kind, step.dy, step.pid], ['scroll', 450, 10]);
  assert.equal(await Mac.runShort('up'), true);
  assert.equal(acts()[1].dy, -450);
  assert.deepEqual(hands.asked.at(-1), ['end', { done: true }]);
});

test('next presses the one control called Next', onMac, async () => {
  hands.screen.items = [
    control(1, 'Button', 'Next steps'),
    control(2, 'Link', 'Next'),
    control(3, 'Button', 'Next', { off: true }),
  ];
  assert.equal(await Mac.runShort('Next'), true);
  assert.deepEqual([acts()[0].kind, acts()[0].n], ['press', 2]);
});

test('when it is not clear what to press, Brok is asked instead', onMac, async () => {
  hands.screen.items = [control(1, 'Link', 'Next'), control(2, 'Link', 'Next')];
  assert.equal(await Mac.runShort('next'), false);
  hands.screen.items = [];
  assert.equal(await Mac.runShort('go back'), false);
  assert.deepEqual(acts(), []);
  assert.deepEqual(hands.asked.at(-1), ['end', { done: false }]);
});

test('back uses the button of the browser, not one on the page', onMac, async () => {
  hands.screen.items = [
    control(8, 'Button', 'Back'),
    control(2, 'Button', 'Back'),
    control(1, 'Link', 'Back'),
  ];
  assert.equal(await Mac.runShort('go back'), true);
  assert.equal(acts()[0].n, 2);
});

test('it goes on in the window Brok just worked in', onMac, async () => {
  noteLastJob({ goal: 'x', report: 'x', app: 'Brave' });
  hands.instead.begin = () => ({ ok: true, ownWindow: 'Shop', ownWindowApp: 'Brave' });
  await Mac.runShort('down');
  assert.deepEqual(
    acts().map(({ kind, target }) => target || kind),
    ['own window', 'scroll'],
  );
  const [, began] = hands.asked[0];
  assert.deepEqual([began.lastApp, began.isFollowUp], ['Brave', true]);
  hands = fakeHands();
  hands.instead.begin = () => ({ ok: true, ownWindow: 'Shop', ownWindowApp: 'Chrome' });
  await Mac.runShort('down');
  assert.equal(acts().length, 1);
});

test('password apps are left alone', onMac, async () => {
  hands.instead.see = () => ({ app: 'Passwords', offLimits: true, items: [], pid: 30 });
  assert.equal(await Mac.runShort('down'), false);
  assert.deepEqual(acts(), []);
});

test('a scroll that was cut short is not done a second time', onMac, async () => {
  hands.instead.act = () => ({ error: 'The scroll was cut short', cut: true });
  assert.equal(await Mac.runShort('down'), true);
  hands.instead.act = () => ({ error: 'No' });
  assert.equal(await Mac.runShort('down'), false);
});

test('a button can be named, but only plainly', () => {
  const names = {
    'Click Reply.': 'reply',
    'press the Save button': 'save',
    'Hey Brok, click on Sign in please': 'sign in',
    'tap the Settings tab': 'settings',
  };
  for (const [said, name] of Object.entries(names)) assert.equal(controlNamedIn(said), name, said);
  for (const said of [
    'click',
    'click it',
    'click Save and then close it',
    'press enter',
    'press command S',
    'click the first one',
    'press play when I say so',
    'click the thing that shows me all of my photos',
    'I clicked Save',
  ])
    assert.equal(controlNamedIn(said), null, said);
});

test('the one button with that name is pressed, and nothing that sends or is unclear', onMac, async () => {
  hands.screen.items = [
    control(1, 'Button', 'Reply'),
    control(2, 'Button', 'Reply all'),
    control(3, 'Button', 'Send'),
    control(4, 'Link', 'Notes'),
    control(5, 'Tab', 'Notes'),
    control(6, 'StaticText', 'Budget'),
  ];
  assert.equal(await Mac.runShort('Click Reply'), true);
  assert.deepEqual([acts()[0].kind, acts()[0].n], ['press', 1]);
  for (const said of ['click Send', 'click Notes', 'click Budget', 'click Archive'])
    assert.equal(await Mac.runShort(said), false, said);
  assert.equal(acts().length, 1);
});

test('tabs and zoom only work in a browser, top and bottom anywhere', onMac, async () => {
  assert.equal(await Mac.runShort('scroll to the top'), true);
  assert.equal(await Mac.runShort('new tab'), false);
  hands.app = { name: 'Brave', bundleId: 'com.brave.Browser', pid: 20 };
  for (const said of ['new tab', 'next tab', 'zoom in']) assert.equal(await Mac.runShort(said), true);
  assert.deepEqual(
    acts().map(({ keys }) => keys),
    ['home', 'cmd+t', 'ctrl+tab', 'cmd+='],
  );
});

test('a little more goes on the same way, a little', onMac, async () => {
  await Mac.runShort('scroll up');
  assert.equal(await Mac.runShort('a little more'), true);
  await Mac.runShort('down a bit');
  assert.equal(await Mac.runShort('more'), true);
  assert.deepEqual(
    acts().map(({ dy }) => dy),
    [-450, -150, 150, 450],
  );
});
