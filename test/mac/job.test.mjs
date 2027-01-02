import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { act, finish, useFakeClaudeApi } from '../helpers/fake-claude-api.mjs';
import { fakeHands } from '../helpers/fake-hands.mjs';
import { startFakeNotch } from '../helpers/fake-notch.mjs';
import { useRecording } from '../helpers/recording.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';
import { until } from '../helpers/talk.mjs';

const NOTCH_PORT = 9680;
const sandbox = useSandbox({ BROK_NOTCH_URL: `http://127.0.0.1:${NOTCH_PORT}` });
const home = process.env.HOME;
const CONFIG = {
  boxes: false,
  apiProvider: 'anthropic',
  apiModel: 'claude-haiku-5-5',
  macRules: 'Never use Safari.',
};
sandbox.writeConfig(CONFIG);
fs.writeFileSync(process.env.BROK_KEYS_FILE, JSON.stringify({ 'Brok Settings/apiKey': 'made-up-key' }));
sandbox.writeDatabase({
  agents: {
    brok: { id: 'brok', name: 'Brok', kind: 1, access: 'ask' },
    nova: { id: 'nova', name: 'Nova', kind: 1 },
  },
  settings: { mainAgentId: 'brok' },
  transcripts: { brok: [], nova: [] },
});
const api = useFakeClaudeApi();
const { db } = await import('../../backend/src/lib/store.ts');
const Config = await import('../../backend/src/config/config.ts');
const Approvals = await import('../../backend/src/modules/approvals/index.ts');
const { Attention } = await import('../../backend/src/modules/approvals/index.ts');
const Mac = await import('../../backend/src/modules/mac/index.ts');
const toolNamed = name => Mac.TOOLS.find(tool => tool.name === name);
const useMac = goal => toolNamed('use_mac').run('brok', { goal });

let notch;
let hands;

const steady = text =>
  text
    .replaceAll(home, '<home>')
    .replace(/\\nThe job you did for them just before this one\..*?<\/screen_[0-9a-f]{6}>/g, '')
    .replace(/screen_[0-9a-f]{6}/g, 'screen_tag')
    .replace(/Today is .*?\)\./g, 'Today is <now>.')
    .replace(/captures\/[\dT-]+/g, 'captures/<time>')
    .replace(/"\d{13}:\d+"/g, '"<line>"')
    .replace(/after \d+ rounds/g, 'after <n> rounds');
const compare = useRecording(path.join(import.meta.dirname, 'job-recorded.json'), steady);

const lastQuestion = () => {
  const { system, tools, ...rest } = api.asked.at(-1);
  return rest;
};
const withoutWatching = asked => asked.filter(([op]) => op !== 'touched' && op !== 'waiting');

async function record(name, goal = 'Tidy the note') {
  const report = await useMac(goal);
  const rows = db.transcripts.brok
    .splice(0)
    .map(row => row.body.message?.approval)
    .filter(Boolean)
    .map(({ status, surface, command, summary }) => ({ status, surface, command, summary }));
  compare(name, {
    report,
    hands: withoutWatching(hands.asked),
    model: lastQuestion(),
    rows,
  });
  return report;
}

async function answerNext(resolution) {
  const asked = await until(() => Attention.listPending()[0], 'Brok asks');
  Approvals.resolve(asked.id, resolution);
  return asked;
}

const done = finish('All done.');
const failedStep = () => JSON.stringify(api.asked.at(-1).messages);
const doneSteps = () => hands.asked.filter(([op]) => op === 'act').map(([, step]) => step.kind);

before(async () => {
  notch = await startFakeNotch(NOTCH_PORT, sandbox.folder);
  notch.answers['/hands'] = given => hands.answer(given);
  notch.answers['/focus'] = () => ({ app: 'Notes', url: 'https://example.com/a', text: 'all of the text' });
});
beforeEach(() => {
  hands = fakeHands();
  api.reset();
  delete db.macWays;
});
after(() => notch.stop());

test('the instructions and the tools of the driver stay as they are', async () => {
  api.script.push(done);
  await useMac('Look');
  const { system, tools } = api.asked[0];
  compare('instructions', { system, tools });
});

test('a job reads the window, does its steps and reports', async () => {
  hands.instead.pointed = () => ({
    app: 'Notes',
    selected: 'milk',
    selectedIn: 'Notes',
    document: '/tmp/a.txt',
    documentIn: 'Notes',
    during: [{ role: 'Button', label: 'Send', app: 'Notes' }],
  });
  api.script.push(
    act(
      'Writing the list',
      { kind: 'open', target: 'example.com/list' },
      { kind: 'open', target: 'Notes' },
      { kind: 'press', n: 1 },
      { kind: 'press', n: 1, count: 2, right: true },
      { kind: 'focus', n: 4 },
      { kind: 'type', n: 4, text: 'Food\r\n\u0007and more', replace: true },
      {
        kind: 'type',
        text: '# Big\n- **one**\n- [two](https://example.com)\n1. three\nplain `code` *soft*',
        rich: true,
      },
      { kind: 'key', keys: 'cmd+l' },
      { kind: 'menu', path: ['File', 'Export'] },
      { kind: 'scroll', dy: -300 },
      { kind: 'scroll', n: 2 },
      { kind: 'point', n: 1, label: 'here' },
      { kind: 'point', n: 1 },
      { kind: 'wait', ms: 5 },
      { kind: 'press', n: 7 },
    ),
    finish('Wrote it down.'),
  );
  assert.equal(await record('steps'), 'Done.\n\nWrote it down.');
});

test('formatted text for a web page keeps its Markdown beside it, for editors that read that', async () => {
  const text = '# Trip\n- [ ] Pack\n\n| Day | Plan |\n| --- | --- |\n| Monday | Beach |';
  const typedIn = async app => {
    hands.app.name = app;
    api.script.push(act('Writing', { kind: 'type', text, rich: true }), done);
    hands.asked.length = 0;
    await useMac('Write it');
    return hands.asked.find(([op, step]) => op === 'act' && step.kind === 'type')[1];
  };
  const onWebPage = await typedIn('Brave Browser');
  assert.equal(onWebPage.text, text);
  assert.match(onWebPage.html, /<input type="checkbox"> Pack.*<table>/);
  const inNotes = await typedIn('Notes');
  assert.doesNotMatch(inNotes.text, /# Trip|---/);
  assert.match(inNotes.html, /\[ \] Pack.*<table>/);
});

test('pictures, reading and showing', async () => {
  api.script.push(
    act(
      'Looking',
      { kind: 'look' },
      { kind: 'read' },
      { kind: 'capture', label: 'The Note!' },
      { kind: 'capture' },
    ),
    act(
      'Showing',
      { kind: 'click', x: 5, y: 6 },
      { kind: 'drag', x: 1, y: 1, toX: 3, toY: 3 },
      { kind: 'drag', x: 1, y: 1, toX: 30, toY: 3 },
      { kind: 'draw', mark: 'arrow', n: 1, label: 'press this', color: 'blue' },
      { kind: 'draw', mark: 'circle', text: 'buy bread', color: 'mud', say: ' this  is it ' },
      { kind: 'say', text: 'Nearly there' },
      { kind: 'show', n: 1, label: 'Click here' },
      {
        kind: 'fill',
        fields: [{ n: 4, text: 'Bread' }, { n: 2, text: 'Milk' }, { n: 'x', text: 'no' }, null],
      },
    ),
    done,
  );
  const report = await record('pictures');
  assert.match(report, /Files saved on this Mac:\n.*01-the-note\.jpg\n.*02-screen\.jpg/);
});

const REFUSED = {
  'a number that is not there': [{ kind: 'press', n: 99 }],
  'a press without a number': [{ kind: 'press' }],
  'a click without a picture': [{ kind: 'click', x: 1, y: 2 }],
  'nothing to type': [{ kind: 'type', text: '\u0007' }],
  'no menu': [{ kind: 'menu' }],
  'text that is not on the screen': [{ kind: 'draw', text: 'nowhere' }],
  'nothing to draw on': [{ kind: 'draw' }],
  'an empty line to say': [{ kind: 'say', text: ' ' }],
  'an empty form': [{ kind: 'fill', fields: [] }],
  'Brok’s own page': [{ kind: 'open', target: 'http://localhost:8799/' }],
};
for (const [name, steps] of Object.entries(REFUSED))
  test(`refused: ${name}`, async () => {
    api.script.push(act('Trying', ...steps, { kind: 'wait' }), done);
    await record(`refused: ${name}`);
    assert.match(failedStep(), /1\. failed: .*The steps after it were not done/);
    assert.deepEqual(doneSteps(), []);
  });

test('sending waits for a yes and looks again before it presses', async () => {
  api.script.push(act('Sending', { kind: 'press', n: 3 }), done);
  const [asked] = await Promise.all([answerNext(1), record('send, yes')]);
  assert.equal(asked.summary, 'I want to press “Send” in Notes.');
  assert.deepEqual(doneSteps(), ['press']);
  const order = hands.asked.map(([op]) => op).filter(op => ['live', 'settle', 'act'].includes(op));
  assert.deepEqual(order, ['live', 'settle', 'live', 'act']);
});

test('a no means the step is not done', async () => {
  api.script.push(act('Sending', { kind: 'press', n: 3 }, { kind: 'wait' }), done);
  await Promise.all([answerNext(2), record('send, no')]);
  assert.deepEqual(doneSteps(), []);
  assert.match(failedStep(), /The user said no to this/);
});

test('a yes does not count when the screen changed while Brok waited', async () => {
  api.script.push(act('Sending', { kind: 'press', n: 3 }), done);
  const changing = answerNext(1).then(() => {
    hands.focused = { role: 'TextField', label: 'Somewhere else' };
  });
  await Promise.all([changing, record('send, changed')]);
  assert.deepEqual(doneSteps(), []);
  assert.match(failedStep(), /The screen changed before that step/);
});

test('Run everything skips small questions but never the final ones', async () => {
  db.agents.brok.access = 'full';
  hands.app = { name: 'Finder', bundleId: 'com.apple.finder', pid: 10 };
  api.script.push(
    act('Looking', { kind: 'look' }),
    act('Moving', { kind: 'drag', x: 1, y: 1, toX: 40, toY: 40 }, { kind: 'press', n: 3 }),
    done,
  );
  await Promise.all([answerNext(1), record('run everything')]);
  assert.deepEqual(doneSteps(), ['drag', 'press']);
  db.agents.brok.access = 'ask';
});

test('a terminal line is judged as a command and Return needs exactly that line', async () => {
  hands.app = { name: 'Terminal', bundleId: 'com.apple.Terminal', pid: 11 };
  hands.focused = { role: 'TextArea', label: 'shell', tail: 'sam@mac ~ % brew install made-up' };
  api.script.push(
    act(
      'Typing',
      { kind: 'type', text: 'brew install ' },
      { kind: 'type', text: 'made-up' },
      { kind: 'key', keys: 'return' },
    ),
    act('Again', { kind: 'key', keys: 'return' }),
    done,
  );
  const answers = (async () => {
    for (let times = 0; times < 3; times++) await answerNext(1);
  })();
  await Promise.all([answers, record('terminal')]);
  assert.deepEqual(doneSteps(), ['type', 'type', 'key', 'key']);
});

test('a line that was cut short is forgotten, so Return asks', async () => {
  hands.app = { name: 'Terminal', bundleId: 'com.apple.Terminal', pid: 11 };
  hands.focused = { role: 'TextArea', label: 'shell', tail: '% brew install made-up' };
  hands.instead.act = ({ kind }) =>
    kind === 'type' ? { cut: true, error: 'The user typed.' } : { ok: true };
  api.script.push(
    act('Typing', { kind: 'type', text: 'brew install made-up' }),
    act('Return', { kind: 'key', keys: 'return' }),
    done,
  );
  await Promise.all([answerNext(1).then(() => answerNext(2)), record('terminal, cut')]);
  assert.deepEqual(doneSteps(), ['type']);
});

const CHANGES = {
  'another app came forward': {
    live: () => ({ app: { name: 'Mail', pid: 77 }, target: { label: 'New note' } }),
  },
  'the button has another name now': {
    live: () => ({ app: { name: 'Notes', pid: 10 }, target: { label: 'Delete' } }),
  },
  'the button is gone': {
    live: () => ({ app: { name: 'Notes', pid: 10 }, target: { error: 'That item is gone.' } }),
  },
  'a password app is in front': { live: () => ({ app: { name: 'Passwords', pid: 10 }, offLimits: true }) },
  'the user never pauses': { quiet: () => ({ error: 'They never paused.' }) },
  'a password box': { act: () => ({ error: 'secure' }) },
};
for (const [name, instead] of Object.entries(CHANGES))
  test(`stopped at the last moment: ${name}`, async () => {
    hands.instead = instead;
    const step = instead.quiet ? { kind: 'menu', path: ['File'] } : { kind: 'press', n: 1 };
    api.script.push(act('Pressing', step), done);
    await record(`last moment: ${name}`);
    assert.equal(doneSteps().length, instead.act ? 1 : 0);
    assert.match(failedStep(), /1\. failed/);
  });

test('a click on something else than expected is checked under its real name', async () => {
  hands.under = { role: 'Button', label: 'Delete' };
  api.script.push(
    act('Looking', { kind: 'look' }),
    act('Clicking', { kind: 'click', x: 1, y: 1, label: 'Cancel' }),
    done,
  );
  const [asked] = await Promise.all([answerNext(2), record('click, other name')]);
  assert.match(asked.summary, /press “Delete”/);
  assert.deepEqual(doneSteps(), []);
});

test('Brok’s own window is never clicked', async () => {
  hands.under = { own: true };
  api.script.push(act('Looking', { kind: 'look' }), act('Clicking', { kind: 'click', x: 1, y: 1 }), done);
  await record('click, own window');
  assert.deepEqual(doneSteps(), []);
});

test('something that covers the button is checked by itself', async () => {
  const covered = { role: 'Button', label: 'Buy now' };
  hands.instead.act = ({ agreed }) => (agreed.includes('Buy now') ? { ok: true } : { covered });
  api.script.push(act('Pressing', { kind: 'press', n: 1 }), act('Pressing', { kind: 'press', n: 1 }), done);
  await Promise.all([answerNext(1).then(() => answerNext(2)), record('covered')]);
  assert.deepEqual(doneSteps(), ['press', 'press', 'press']);
});

test('what the user says while Brok works is heard, and stop stops it', async () => {
  api.script.push(
    () => {
      assert.equal(Mac.steer('brok', '[voice] use the blue one'), true);
      return act('One', { kind: 'wait' });
    },
    () => {
      assert.equal(Mac.steer('brok', 'and be quick'), true);
      return finish('Finished too early');
    },
    () => {
      Mac.steer('brok', 'Never mind!');
      return act('Two', { kind: 'wait' });
    },
  );
  const report = await record('steered');
  assert.match(report, /^Not finished\.\n\nThe user stopped you\. Got as far as: One/);
  assert.equal(Mac.steer('brok', 'hello'), false);
  assert.equal(Mac.progress(), null);
});

test('Escape stops a job in the middle of its steps', async () => {
  hands.instead.act = () => ({ stopped: 'escape' });
  api.script.push(act('One', { kind: 'wait' }, { kind: 'wait' }));
  assert.match(await record('escape'), /pressed Escape twice/);
  assert.equal(doneSteps().length, 1);
});

test('Escape also stops it while the model thinks', async () => {
  let asks = 0;
  hands.instead.touched = () => (++asks > 1 ? { stopped: 'escape' } : {});
  api.script.push(
    () => new Promise(resolve => setTimeout(() => resolve(act('Late', { kind: 'wait' })), 1200)),
  );
  assert.match(await useMac('Think long'), /pressed Escape twice/);
});

test('words said too late go back to the chat', async () => {
  const late = [];
  Mac.onUnheard(words => late.push(words));
  hands.instead.end = () => {
    Mac.steer('brok', 'one more thing');
    return { ok: true };
  };
  api.script.push(done);
  await useMac('Look');
  assert.deepEqual(late, ['one more thing']);
});

test('teach mode waits for the user and says when they click elsewhere', async () => {
  const answers = [{ ok: true }, { elsewhere: { x: 1, y: 2 } }, { timeout: true }, { stopped: 'escape' }];
  hands.instead.teach = () => answers.shift();
  const show = act('Teaching', { kind: 'show', n: 1, label: 'Click here' });
  api.script.push(show, show, show, show);
  assert.match(await record('teach'), /pressed Escape twice/);
});

test('reading is asked of the window Brok works in', async () => {
  api.script.push(act('Reading', { kind: 'read' }), done);
  await useMac('Read it');
  assert.match(notch.asked.findLast(({ route }) => route.startsWith('/focus')).route, /&mine=1$/);
});

test('an app with passwords is never read or pictured', async () => {
  hands.screen = { offLimits: true, items: [] };
  hands.app = { name: 'Passwords', bundleId: 'com.apple.Passwords', pid: 30 };
  hands.instead.live = () => ({ app: hands.app, offLimits: true });
  api.script.push(
    act('Looking', { kind: 'look' }),
    act('Reading', { kind: 'read' }),
    act('Saving', { kind: 'capture' }),
    done,
  );
  await record('passwords');
  assert.equal(
    hands.asked.some(([op]) => op === 'shot'),
    false,
  );
});

test('missing permissions are explained', async () => {
  hands.instead.shot = () => ({ error: 'screen' });
  api.script.push(act('Looking', { kind: 'look' }), done);
  await record('no screen recording');
  hands = fakeHands();
  hands.instead.begin = () => ({ error: 'accessibility' });
  assert.match(await useMac('Look'), /needs Accessibility permission/);
  assert.deepEqual(
    hands.asked.map(([op]) => op),
    ['begin', 'end'],
  );
  hands.instead = { see: () => ({ error: 'accessibility' }) };
  await assert.rejects(useMac('Look'), /needs Accessibility permission/);
  assert.equal(Mac.progress(), null);
});

test('only the last screens are kept for the model', async () => {
  const look = act('Looking', { kind: 'look' });
  api.script.push(look, look, look, { text: 'I think that is it.' });
  assert.equal(await record('older screens'), 'Done.\n\nI think that is it.');
  assert.match(failedStep(), /an older screen, gone now/);
});

test('a job that goes on for ever ends', async () => {
  for (let round = 0; round < 41; round++) api.script.push(act('Again', { kind: 'say', text: 'still here' }));
  const report = await useMac('Go on');
  assert.match(
    report,
    /^Not finished\.\n\nRan out of time after 40 rounds\. Last thing: Again\. Again; Again; Again; Again$/,
  );
});

test('a model that stumbles is asked once more', async () => {
  api.script.push({ status: 529 }, { status: 529 }, done);
  assert.equal(await useMac('Look'), 'Done.\n\nAll done.');
  api.script.push({ status: 401, body: 'bad key' });
  await assert.rejects(useMac('Look'), /401: bad key/);
  assert.equal(Mac.progress(), null);
});

const models = () => api.asked.map(({ model }) => model.split('-')[1]);
const bad = act('Trying', { kind: 'press', n: 99 });
const fine = act('Going on', { kind: 'say', text: 'still here' });

test('two failures in a row bring in the stronger model, one does not', async () => {
  api.script.push(bad, fine, bad, bad, done);
  await useMac('Look');
  assert.deepEqual(models(), ['haiku', 'haiku', 'haiku', 'haiku', 'sonnet']);
  const { thinking, output_config, max_tokens } = api.asked.at(-1);
  assert.deepEqual([thinking, output_config, max_tokens], [undefined, { effort: 'low' }, 16_000]);
});

test('giving up gets one second look by the stronger model', async () => {
  api.script.push(finish('I am stuck.', false), finish('Found it.'));
  assert.equal(await useMac('Look'), 'Done.\n\nFound it.');
  assert.deepEqual(models(), ['haiku', 'sonnet']);
  assert.match(failedStep(), /take a fresh look before giving up/);
  api.reset();
  api.script.push(finish('Stuck.', false), finish('They have to sign in.', false));
  assert.equal(await useMac('Look'), 'Not finished.\n\nThey have to sign in.');
});

test('after a no from the user nothing tries again', async () => {
  api.script.push(act('Sending', { kind: 'press', n: 3 }), finish('They said no.', false));
  await Promise.all([answerNext(2), useMac('Send it')]);
  assert.deepEqual(models(), ['haiku', 'haiku']);
});

test('a job that takes long goes on with the stronger model', async () => {
  for (let round = 0; round < 19; round++) api.script.push(fine);
  api.script.push(done);
  await useMac('Look');
  assert.deepEqual([models()[17], models()[18]], ['haiku', 'sonnet']);
});

test('a model the user chose for this is never swapped', async () => {
  Config.set({ macModel: 'claude-haiku-5-5' });
  api.script.push(bad, bad, finish('Stuck.', false));
  await useMac('Look');
  Config.set({ macModel: '' });
  assert.deepEqual(models(), ['haiku', 'haiku', 'haiku']);
});

test('find brings text into view and needs words', async () => {
  api.script.push(act('Finding', { kind: 'find', text: ' Budget ' }), act('Finding', { kind: 'find' }), done);
  await useMac('Look');
  assert.deepEqual(hands.asked.find(([op]) => op === 'act')[1].text, 'Budget');
  assert.match(failedStep(), /brought “Budget” into view/);
  assert.match(failedStep(), /find needs text/);
});

test('the stand in model is not asked to leave thinking out', async () => {
  api.script.push({ status: 529 }, done);
  await useMac('Look');
  assert.deepEqual(models(), ['haiku', 'sonnet']);
  assert.equal(api.asked[1].thinking, undefined);
});

test('new downloads are part of the report, half finished ones are not', async () => {
  fs.mkdirSync(path.join(home, 'Downloads'), { recursive: true });
  api.script.push(() => {
    for (const name of ['bill.pdf', 'film.crdownload', '.hidden'])
      fs.writeFileSync(path.join(home, 'Downloads', name), 'x');
    return done;
  });
  const report = await useMac('Get the bill');
  assert.equal(steady(report), 'Done.\n\nAll done.\n\nFiles saved on this Mac:\n<home>/Downloads/bill.pdf');
});

test('what a job costs is written down', () => {
  const last = db.usage.at(-1);
  assert.equal(last.agentId, 'brok');
  assert.equal(last.source, 'user');
  assert.equal(last.account, 'api');
  assert.deepEqual(
    [last.input, last.cacheRead, last.cacheWrite, last.output, last.ok],
    [100, 20, 10, 7, true],
  );
});

test('only one job runs at a time and the notch can follow it', async () => {
  api.script.push(async () => {
    assert.match(await useMac('Another'), /Already using the Mac/);
    assert.match(
      await toolNamed('ask_for_mac_step').run('nova', { goal: 'x' }),
      /something else right now|only works on a Mac/,
    );
    const { id, startedAt, ...rest } = Mac.progress();
    assert.equal(id, String(startedAt));
    compare('progress', rest);
    return act('Talking', { kind: 'say', text: 'Hello there' });
  });
  api.script.push(() => {
    compare('progress later', { ...Mac.progress(), id: 0, startedAt: 0 });
    return done;
  });
  await useMac('Look');
});

test('only Brok may use the Mac, and it needs a goal and a key', async () => {
  assert.match(await toolNamed('use_mac').run('nova', { goal: 'x' }), /^Only Brok can use/);
  assert.equal(await toolNamed('use_mac').run('brok', { goal: ' ' }), 'Say what to do.');
  assert.equal(Mac.able(), true);
  Config.set({ apiProvider: 'ollama' });
  Config.set({ apiKey: '' });
  if (!Mac.able()) assert.match(await useMac('Look'), /^This is not switched on/);
  Config.set({ apiKey: 'made-up-key', apiProvider: 'anthropic' });
});

test(
  'another Bot asks the user before Brok does a step for it',
  { skip: process.platform !== 'darwin' },
  async () => {
    const ask = toolNamed('ask_for_mac_step').run;
    assert.equal(await ask('brok', { goal: 'x' }), 'Use use_mac yourself.');
    assert.equal(await ask('nova', {}), 'Say what to do.');
    const refused = ask('nova', { goal: 'Get the bill', why: 'I need  it.' });
    const { said } = await answerNext(2);
    assert.equal(
      said,
      'Hey, Nova would like me to do something on your Mac for it. I need it. Is that okay?',
    );
    assert.match(await refused, /^The user said no/);
    api.script.push(done);
    const allowed = ask('nova', { goal: 'Get the bill' });
    await answerNext(1);
    assert.equal((await allowed).split('\n')[0], 'Done.');
    assert.match(JSON.stringify(api.asked[0]), /Nova asked for this, and the user agreed: Get the bill/);
  },
);

test('warming up asks for one word, and not again within minutes', async () => {
  api.script.push({ text: 'Yes' });
  assert.equal(Mac.warm(), true);
  assert.equal(Mac.warm(), false);
  await until(() => api.asked.length, 'the question');
  const { system, tools, ...rest } = api.asked[0];
  compare('warm', rest);
});

const chatWith = (person, words) => () => {
  hands.screen.page = { url: `https://chat.example/${person}` };
  hands.focused = { role: 'TextArea', label: 'Message', tail: words };
};
const pressReturn = act('Sending', { kind: 'key', keys: 'return' });

test('a yes to writing in a chat shows the words and covers that chat for the job, not another', async () => {
  chatWith('sam', 'hello Sam')();
  const see = hands.instead;
  let looks = 0;
  see.see = () => {
    looks++;
    if (looks === 3) chatWith('kim', 'hello Kim')();
    return null;
  };
  api.script.push(pressReturn, pressReturn, pressReturn, done);
  const working = useMac('Chat with them');
  const first = await answerNext(1);
  assert.match(first.summary, /send “hello Sam” in Notes, and carry on writing in this same chat/);
  const second = await until(
    () => Attention.listPending().find(({ id }) => id !== first.id),
    'Brok asks about the other chat',
  );
  assert.match(second.summary, /hello Kim/);
  assert.deepEqual(doneSteps(), ['key', 'key']);
  Approvals.resolve(second.id, 2);
  await working;
  assert.deepEqual(doneSteps(), ['key', 'key']);
  db.transcripts.brok.length = 0;
});

const pressBackspace = act('Removing', { kind: 'key', keys: 'backspace' });

async function questionsFor(app, pages, answers = []) {
  hands.app = app;
  hands.focused = { role: 'WebArea', label: 'Page' };
  const acts = () => hands.asked.filter(([op]) => op === 'act').length;
  hands.instead.see = () => {
    const url = pages[Math.min(acts(), pages.length - 1)];
    return { ...hands.screen, ...app, app: app.name, running: [], page: url ? { url } : undefined };
  };
  api.script.push(...pages.map(() => pressBackspace), done);
  const asked = [];
  let isOver = false;
  const working = useMac('Remove the clips').finally(() => (isOver = true));
  while (!isOver) {
    const next = Attention.listPending().find(({ id }) => !asked.some(one => one.id === id));
    if (next) {
      asked.push(next);
      Approvals.resolve(next.id, answers[asked.length - 1] ?? 1);
    }
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  await working;
  db.transcripts.brok.length = 0;
  return asked.map(({ summary }) => summary);
}

test('a yes to deleting covers that app for the job, never files, email or chats', async () => {
  const editor = { name: 'Cutter', bundleId: 'app.cutter', pid: 21 };
  const [question, ...more] = await questionsFor(editor, ['', '', '']);
  assert.match(question, /and other things I select there until this job is over/);
  assert.deepEqual([more.length, doneSteps().length], [0, 3]);
  for (const name of ['Finder', 'Mail', 'Slack', 'Microsoft Outlook']) {
    hands.asked.length = 0;
    const each = await questionsFor({ name, bundleId: `x.${name}`, pid: 22 }, ['', '']);
    assert.equal(each.length, 2, name);
    assert.doesNotMatch(each[0], /other things/);
  }
});

test('in a browser a yes to deleting covers one page, and never webmail or a drive', async () => {
  const browser = { name: 'Brave Browser', bundleId: 'com.brave.Browser', pid: 23 };
  const cutter = 'https://cutter.example/edit/1';
  const cases = [
    [[cutter, `${cutter}?t=4`, `${cutter}#end`], 1],
    [[cutter, 'https://cutter.example/projects', cutter], 2],
    [['https://mail.google.com/mail/u/0', 'https://mail.google.com/mail/u/0'], 2],
    [['https://drive.google.com/drive', 'https://drive.google.com/drive'], 2],
    [['', ''], 2],
  ];
  for (const [pages, questions] of cases) {
    hands.asked.length = 0;
    assert.equal((await questionsFor(browser, pages)).length, questions, pages.join(' '));
  }
});

test('a no to deleting is not remembered as a yes', async () => {
  const editor = { name: 'Cutter', bundleId: 'app.cutter', pid: 24 };
  assert.equal((await questionsFor(editor, ['', ''], [2, 2])).length, 2);
  assert.deepEqual(doneSteps(), []);
});

test('a window is moved and an app is quit in one step, and a terminal is asked about', async () => {
  db.agents.brok.access = 'ask';
  hands.instead.see = () => ({
    ...hands.screen,
    ...hands.app,
    app: 'Notes',
    place: 'the left screen',
    running: ['Notes', 'Brave', 'iTerm2'],
  });
  api.script.push(
    act(
      'Moving',
      { kind: 'place', app: 'Brave', screen: 'macbook', fill: true },
      { kind: 'quit', app: 'brave' },
    ),
    act('Quitting', { kind: 'quit', app: 'iterm' }),
    done,
  );
  const working = useMac('Put Brave on my MacBook screen');
  const asked = await answerNext(2);
  assert.match(asked.command || asked.summary, /iTerm2/);
  await working;
  const steps = hands.asked.filter(([op]) => op === 'act').map(([, step]) => step);
  assert.deepEqual(
    steps.map(({ kind, app, screen }) => [kind, app, screen]),
    [
      ['place', 'Brave', 'macbook'],
      ['quit', 'Brave', undefined],
    ],
  );
  assert.equal(hands.asked.find(([op]) => op === 'begin')[1].goal, 'Put Brave on my MacBook screen');
  assert.match(JSON.stringify(api.asked[0].messages), /On: the left screen/);
});

test('the next job knows what the one before it did', async () => {
  api.script.push(finish('Xcode is open.'), done);
  await useMac('Open Xcode');
  await useMac('Close it');
  const opening = JSON.stringify(api.asked[1].messages);
  assert.match(opening, /just before this one[\s\S]*Asked: Open Xcode[\s\S]*Xcode is open/);
});

test('steps that finish the goal by themselves end the job without another turn', async () => {
  const ending = act('Moving', { kind: 'place', app: 'Brave', screen: 'left' });
  ending.calls[0].args.endsWith = 'Brave is on the left.';
  api.script.push(ending);
  assert.equal(await useMac('Move Brave to the left screen'), 'Done.\n\nBrave is on the left.');
  assert.equal(api.asked.length, 1);
});

test('a step that failed, or one that has to be checked, never ends the job by itself', async () => {
  const endingWith = step => {
    const answer = act('Working', step);
    answer.calls[0].args.endsWith = 'All good.';
    return answer;
  };
  api.script.push(endingWith({ kind: 'press', n: 1 }), done);
  assert.match(await useMac('Press it'), /All done/);
  hands.instead.act = () => ({ error: 'There is no such screen connected.' });
  api.script.push(endingWith({ kind: 'place', app: 'Brave', screen: 'left' }), finish('No such screen.'));
  assert.match(await useMac('Move Brave'), /No such screen/);
});

const pictured = () => (hands.screen.items = []);
const lastPicture = () => JSON.stringify(api.asked.at(-1).messages.at(-1));
test('a click in a close-up lands on the right spot of the screen', async () => {
  const closeUp = { x: 10, y: 20, w: 30, h: 15 };
  hands.instead.shot = ({ region } = {}) =>
    region && { jpeg: 'AAAA', width: 600, height: 300, originX: region.x, originY: region.y, perPixel: 0.1 };
  api.script.push(
    act('Looking', { kind: 'look' }),
    act('Closer', { kind: 'look', ...closeUp }),
    act('Clicking', { kind: 'click', x: 300, y: 150, label: 'New note' }),
    done,
  );
  await useMac('Press the tiny button');
  const shots = hands.asked.filter(([op]) => op === 'shot').map(([, given]) => given.region);
  assert.deepEqual(shots, [undefined, { x: 30, y: 60, w: 60, h: 30 }]);
  const { x, y } = hands.asked.find(([op, step]) => op === 'act' && step.kind === 'click')[1];
  assert.deepEqual([x, y], [60, 75]);
  assert.match(JSON.stringify(api.asked.at(-1).messages), /only the close-up you asked for, 600 by 300/);
});
test('a close-up that is too small is refused, and one without a picture is a whole look', async () => {
  api.script.push(
    act('Looking', { kind: 'look' }),
    act('Closer', { kind: 'look', x: 1, y: 1, w: 2, h: 2 }),
    done,
  );
  await useMac('Look closely');
  assert.match(failedStep(), /close-up is too small/);
});
test('doing the same thing again without any effect is told, and ends the job in the end', async () => {
  pictured();
  let shots = 0;
  hands.instead.shot = () => ({
    jpeg: 'AAAA',
    width: 100,
    height: 80,
    originX: 0,
    originY: 0,
    perPixel: 1,
    ...(shots++ ? { isSame: true } : {}),
  });
  for (let round = 0; round < 8; round++) api.script.push(act('Pressing', { kind: 'key', keys: 'g' }));
  const report = await useMac('Move it');
  assert.match(report, /^Not finished\.\n\nStopped after doing the same thing 6 times/);
  assert.equal(doneSteps().length, 6);
  assert.match(lastPicture(), /exactly this 5 times/);
  assert.match(lastPicture(), /looks the same as the last picture/);
});
test('the same step again is fine as long as something changes, or it cannot be seen', async () => {
  pictured();
  for (let round = 0; round < 8; round++) api.script.push(act('Next month', { kind: 'key', keys: 'right' }));
  api.script.push(done);
  assert.equal(await useMac('Go eight months on'), 'Done.\n\nAll done.');
  hands = fakeHands();
  api.reset();
  for (let round = 0; round < 8; round++) api.script.push(act('Nudging', { kind: 'key', keys: 'right' }));
  api.script.push(done);
  assert.equal(await useMac('Nudge it'), 'Done.\n\nAll done.');
});
test('a key can be sent to a spot in the picture, and needs a picture for it', async () => {
  api.script.push(
    act('Looking', { kind: 'look' }),
    act('Moving', { kind: 'key', keys: 'g', x: 20, y: 10 }, { kind: 'key', keys: 'y' }),
    done,
  );
  await useMac('Move it');
  const keys = hands.asked
    .filter(([op, step]) => op === 'act' && step.kind === 'key')
    .map(([, step]) => step);
  assert.deepEqual([keys[0].x, keys[0].y, keys[1].x], [50, 40, undefined]);
});
test('after a step that failed the new picture still comes along', async () => {
  pictured();
  hands.instead.act = () => ({ error: 'The user moved the mouse in between.' });
  api.script.push(act('Pressing', { kind: 'key', keys: 'g' }), done);
  await useMac('Move it');
  const [result, picture] = api.asked.at(-1).messages.at(-1).content;
  assert.ok(result.is_error);
  assert.ok(result.content.every(({ type }) => type === 'text'));
  assert.equal(picture.type, 'image');
});
