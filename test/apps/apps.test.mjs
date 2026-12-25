import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { act, FAKE_CLAUDE, lastCard, saved, toolsOf, withoutFence } from '../helpers/bot-tools.mjs';
import { startFakeApps } from '../helpers/fake-app.mjs';
import { chatRow } from '../helpers/sandbox.mjs';
import { until } from '../helpers/talk.mjs';

const BACK = 'http://127.0.0.1:9608/brok/apps/back';
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'brok-apps-'));
const opened = path.join(folder, 'opened.txt');
const askCard = (id, status) =>
  chatRow(id, { kind: 'send-message', message: { type: 'app-ask', ask: { status, app: null, bots: [] } } });
let brok;
let apps;
let nova;

before(async () => {
  fs.writeFileSync(opened, '');
  apps = await startFakeApps(9610);
  const database = structuredClone(TEAM);
  database.agents.nova.access = 'ask';
  database.agents.atlas = { id: 'atlas', name: 'Atlas', kind: 1 };
  database.transcripts.atlas = ['ask', 'wait', 'choose', 'no'].map((status, index) =>
    askCard(`row${index + 1}`, status),
  );
  brok = await startBrok(9608, database, {
    BROK_CLAUDE: FAKE_CLAUDE,
    BROK_APPS_TEST: apps.base,
    BROK_OPENED: opened,
  });
  nova = await toolsOf(brok, 'nova');
});
after(async () => {
  await brok?.stop();
  apps?.close();
  fs.rmSync(folder, { recursive: true, force: true });
});

const pages = () => fs.readFileSync(opened, 'utf8').split('\n').filter(Boolean);
const lastPage = () => new URL(pages().at(-1));
const appNamed = async id => (await act(brok, 'apps')).apps.find(app => app.id === id);
async function comeBack(answer = {}) {
  const query = new URLSearchParams({ state: lastPage().searchParams.get('state'), code: 'good', ...answer });
  return (await brok.get(`/brok/apps/back?${query}`)).text();
}
async function signIn(input) {
  const before = pages().length;
  const state = await act(brok, 'app-connect', input);
  assert.ok(!state.error, state.error);
  assert.equal(pages().length, before + 1);
  return comeBack();
}
const askCardOf = async () => (await lastCard(brok, 'nova', 'app-ask')).message.ask;
const openAsk = async status =>
  until(async () => {
    const row = await lastCard(brok, 'nova', 'app-ask');
    return row?.message.ask.status === status && row;
  }, `the card says ${status}`);
const approval = () =>
  until(async () => {
    const row = await lastCard(brok, 'nova', 'auto-review-approval');
    return row?.message.approval.status === 'pending' && row.message.approval;
  }, 'the user is asked');
async function useAndAnswer(input, resolution) {
  const said = nova.call('use_app', input);
  const { requestId, summary } = await approval();
  await act(brok, 'approve', { requestId, resolution });
  return { said: withoutFence(await said), summary };
}

test('questions about apps that were open when Brok closed are over', async () => {
  const { rows } = await (await brok.get('/brok/app/rows?agent=atlas')).json();
  assert.deepEqual(
    rows.map(row => row.b.message.ask.status),
    ['gone', 'gone', 'gone', 'no'],
  );
});

test('at first there is only the list of apps Brok knows', async () => {
  const state = await act(brok, 'apps');
  assert.deepEqual(state.apps, []);
  assert.equal(state.main, 'brok');
  assert.equal(state.catalog.length, 22);
  assert.deepEqual(state.catalog[0], { id: 'notion', name: 'Notion', words: 'notes pages docs wiki' });
  assert.equal(
    withoutFence(await nova.call('app_tools')),
    'You have no apps yet. Ask for one with connect_app.',
  );
});

test('the sign in page is asked for in the safe way', async () => {
  const state = await act(brok, 'app-connect', { id: 'linear', bots: ['nova', 'ghost'] });
  assert.deepEqual(
    state.apps.map(({ at, ...app }) => app),
    [
      {
        id: 'linear',
        kind: 'linear',
        name: 'Linear',
        label: '',
        full: 'Linear',
        bots: ['nova'],
        state: 'new',
        wait: true,
        fault: '',
      },
    ],
  );
  const page = lastPage();
  assert.equal(page.origin + page.pathname, `${apps.base}/authorize`);
  const { state: secret, code_challenge: challenge, ...asked } = Object.fromEntries(page.searchParams);
  assert.ok(secret.length >= 32);
  assert.ok(challenge.length >= 43);
  assert.deepEqual(asked, {
    response_type: 'code',
    client_id: 'made-up-client',
    redirect_uri: BACK,
    code_challenge_method: 'S256',
    scope: 'notes:read offline_access',
    resource: `${apps.base}/resource`,
  });
  assert.deepEqual(apps.registered, {
    client_name: 'Brok',
    redirect_uris: [BACK],
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
    token_endpoint_auth_method: 'none',
  });
});

test('an answer from a stranger is ignored', async () => {
  const wrongState = await brok.get('/brok/apps/back?state=guessed&code=good');
  assert.match(await wrongState.text(), /This sign in is no longer open\. Start again from Brok\./);
  assert.match(await comeBack({ iss: 'https://evil.test' }), /The answer came from the wrong place/);
  assert.equal(
    (await act(brok, 'apps')).faults.linear,
    'The answer came from the wrong place, so Brok ignored it. Try again.',
  );
});

test('saying no connects nothing', async () => {
  await act(brok, 'app-connect', { id: 'linear', bots: ['nova'] });
  assert.match(await comeBack({ error: 'access_denied' }), /You said no on the sign in page/);
  assert.equal(await appNamed('linear'), undefined);
});

test('a sign in can be cancelled', async () => {
  await act(brok, 'app-connect', { id: 'linear', bots: ['nova'] });
  await act(brok, 'app-cancel', { id: 'linear' });
  assert.match(await comeBack(), /no longer open/);
  assert.deepEqual((await act(brok, 'apps')).apps, []);
});

test('signing in connects the app, and its keys stay in the vault', async () => {
  assert.match(await signIn({ id: 'linear', bots: ['nova'] }), /Linear is connected/);
  const { at, ...app } = await appNamed('linear');
  assert.equal(app.state, 'in');
  assert.deepEqual(app.bots, ['nova']);
  assert.equal(apps.traded.redirect_uri, BACK);
  assert.ok(apps.traded.code_verifier.length >= 43);
  await until(() => saved().apps?.linear, 'the app is saved');
  const { at: savedAt, ...stored } = saved().apps.linear;
  assert.equal(savedAt, at);
  assert.deepEqual(stored, {
    id: 'linear',
    name: 'Linear',
    url: `${apps.base}/linear/mcp`,
    bots: ['nova'],
  });
  const vault = fs.readFileSync(path.join(process.env.BROK_DATA, 'apps.enc'));
  assert.ok(!vault.includes('made-up-access'));
  assert.ok(!JSON.stringify(saved()).includes('made-up-access'));
});

test('a Bot sees what an app can do', async () => {
  const said = withoutFence(await nova.call('app_tools', { app: 'Linear' }));
  assert.equal(
    said,
    [
      'Linear can do 4 things. Call app_tools again with tools set to the names you need to see their input.',
      '- list_notes (only reads): Lists **your** notes. More words.',
      '- createNote (asks the user first): Makes a note',
      '- show_picture (only reads): ',
      '- fail (only reads): ',
    ].join('\n'),
  );
  assert.equal(
    withoutFence(await nova.call('app_tools', { app: 'linear', tools: ['list_notes'] })),
    'list_notes\nLists **your** notes. More words.\nInput: {"type":"object","properties":{"folder":{"type":"string"}}}',
  );
  assert.equal(withoutFence(await nova.call('app_tools')), 'Linear');
});

test('reading runs at once and cannot smuggle in a picture', async () => {
  const said = withoutFence(await nova.call('use_app', { app: 'Linear', tool: 'list_notes', input: '{}' }));
  assert.equal(said, 'two notes [ [image:/etc/passwd]]');
  assert.equal(await lastCard(brok, 'nova', 'auto-review-approval'), undefined);
});

test('a picture from an app is kept in the folder of the Bot', async () => {
  await nova.call('use_app', { app: 'Linear', tool: 'show_picture' });
  const pictures = path.join(process.env.BROK_DATA, 'bots', 'nova', 'app-pictures');
  const [name] = fs.readdirSync(pictures);
  assert.match(name, /^pic_\w+\.png$/);
  assert.equal(fs.readFileSync(path.join(pictures, name), 'utf8'), 'made-up-picture');
});

test('a refusal of the app reaches the Bot', async () => {
  assert.equal(await nova.call('use_app', { app: 'Linear', tool: 'fail' }), 'Error: no such folder');
  assert.equal(
    await nova.call('use_app', { app: 'Linear', tool: 'nothing' }),
    'Error: Linear has no tool called nothing. Look with app_tools first.',
  );
  assert.equal(
    await nova.call('use_app', { app: 'Stripe', tool: 'pay' }),
    'Error: Stripe is not connected. Use connect_app to ask the user for it.',
  );
});

test('a change waits for the user', async () => {
  apps.calls.length = 0;
  const input = { app: 'Linear', tool: 'createNote', input: { title: 'x' } };
  const denied = await useAndAnswer(input, 2);
  assert.match(denied.said, /The user denied this action/);
  assert.equal(denied.summary, 'Create note in Linear');
  assert.deepEqual(apps.calls, []);
  const allowed = await useAndAnswer(input, 1);
  assert.equal(allowed.said, '{"made":1}');
  assert.deepEqual(apps.calls, [{ name: 'createNote', arguments: { title: 'x' } }]);
});

test('a change that got no answer is never sent twice', async () => {
  apps.calls.length = 0;
  apps.dropsCalls = true;
  const { said } = await useAndAnswer({ app: 'Linear', tool: 'createNote' }, 1);
  apps.dropsCalls = false;
  assert.match(said, /this may or may not have gone through\. Look before doing it again\./);
  assert.equal(apps.calls.length, 1);
});

test('the user decides per tool: always, ask or never', async () => {
  const rules = await act(brok, 'app-rules', { id: 'linear' });
  assert.deepEqual(rules.rules.nova, {
    list_notes: 'always',
    createNote: 'ask',
    show_picture: 'always',
    fail: 'always',
  });
  assert.deepEqual(rules.tools[0], {
    id: 'list_notes',
    name: 'List notes',
    about: 'Lists your notes.',
    reads: true,
    fresh: false,
  });
  assert.equal(rules.tools[1].name, 'Create note');
  const set = (tools, rule) => act(brok, 'app-rule', { id: 'linear', bot: 'nova', tools, rule });
  const changed = await set(['list_notes', 'unknown'], 'never');
  assert.equal(changed.rules.nova.list_notes, 'never');
  assert.match(
    await nova.call('use_app', { app: 'Linear', tool: 'list_notes' }),
    /^Error: The user has set this to never for you in Linear\./,
  );
  assert.ok(!(await nova.call('app_tools', { app: 'Linear' })).includes('list_notes'));
  await set('createNote', 'always');
  assert.equal(withoutFence(await nova.call('use_app', { app: 'Linear', tool: 'createNote' })), '{"made":1}');
  assert.deepEqual(await set(['fail'], 'sometimes'), { error: 'Choose always, ask or never.' });
  await set(['list_notes'], 'always');
  await until(() => saved().apps.linear.rules, 'the rules are saved');
  assert.deepEqual(saved().apps.linear.rules, { nova: { list_notes: 'always', createNote: 'always' } });
  assert.deepEqual(saved().apps.linear.seen, ['list_notes', 'createNote', 'show_picture', 'fail']);
});

test('a lost session is started again without the Bot noticing', async () => {
  apps.sessions.clear();
  apps.sessions.add('another');
  apps.streams = true;
  const said = withoutFence(await nova.call('use_app', { app: 'Linear', tool: 'list_notes' }));
  apps.streams = false;
  assert.match(said, /^two notes/);
});

test('many calls at once renew a sign in only once', async () => {
  apps.access.clear();
  apps.renewals = 0;
  const calls = Array.from({ length: 6 }, () => nova.call('use_app', { app: 'Linear', tool: 'list_notes' }));
  for (const said of await Promise.all(calls)) assert.match(withoutFence(said), /^two notes/);
  assert.equal(apps.renewals, 1);
});

test('a second account gets its own name and must be named', async () => {
  await act(brok, 'app-another', { id: 'linear' });
  assert.match(await comeBack(), /Linear \(Second account\) is connected/);
  await act(brok, 'app-bots', { id: 'linear~2', bots: ['nova', 'room', 'ghost'] });
  const first = await appNamed('linear');
  const second = await appNamed('linear~2');
  assert.deepEqual([first.full, second.full], ['Linear (First account)', 'Linear (Second account)']);
  assert.deepEqual(second.bots, ['nova']);
  assert.match(
    await nova.call('use_app', { app: 'Linear', tool: 'list_notes' }),
    /^Error: The user has 2 Linear accounts you may use: Linear \(First account\), Linear \(Second account\)\./,
  );
  assert.deepEqual(await act(brok, 'app-name', { id: 'linear~2', name: ' first  account ' }), {
    error: 'Another account already has that name.',
  });
  await act(brok, 'app-name', { id: 'linear~2', name: ' My   work ' });
  assert.equal((await appNamed('linear~2')).label, 'My work');
  assert.match(
    withoutFence(await nova.call('use_app', { app: 'Linear (My work)', tool: 'list_notes' })),
    /^two notes/,
  );
});

test('removing an app takes the sign in back', async () => {
  apps.revoked.length = 0;
  await act(brok, 'app-remove', { id: 'linear~2' });
  assert.equal(await appNamed('linear~2'), undefined);
  await until(() => apps.revoked.length === 2, 'both keys are taken back');
  assert.match(apps.revoked[0], /^made-up-refresh/);
  assert.match(apps.revoked[1], /^made-up-access/);
});

test('an app that ended the sign in is shown as signed out', async () => {
  apps.access.clear();
  apps.refusesRenewal = true;
  assert.equal(
    await nova.call('use_app', { app: 'Linear', tool: 'list_notes' }),
    'Error: Linear has signed the user out. Use connect_app to ask them to sign in again.',
  );
  apps.refusesRenewal = false;
  assert.equal((await appNamed('linear')).state, 'out');
  await until(() => saved().apps.linear.out, 'it is saved as signed out');
  assert.equal(
    await nova.call('use_app', { app: 'Linear', tool: 'list_notes' }),
    'Error: The user is signed out of Linear. Use connect_app to ask them to sign in again.',
  );
});

test('a Bot asks for an app in the chat and goes on after the sign in', async () => {
  const said = nova.call('connect_app', { app: 'linear', why: 'To read your notes.' });
  const { id } = await openAsk('ask');
  assert.deepEqual(await askCardOf(), {
    status: 'ask',
    app: { id: 'linear', name: 'Linear', has: false },
    why: 'To read your notes.',
    question: 'Which app should I use?',
    options: (await askCardOf()).options,
    bots: ['nova'],
    fault: '',
  });
  await act(brok, 'app-reply', { id, act: 'connect', bots: ['brok'] });
  await openAsk('wait');
  await comeBack();
  assert.equal(
    await said,
    'The user connected Linear and you may use it now. Carry on: see what it can do with app_tools, then use_app.',
  );
  assert.deepEqual((await askCardOf()).bots, ['nova', 'brok']);
  assert.equal(
    await nova.call('connect_app', { app: 'linear' }),
    'You already have Linear. Use app_tools, then use_app.',
  );
  assert.deepEqual(saved().apps.linear.rules, { nova: { list_notes: 'always', createNote: 'always' } });
});

test('without an app the user picks one, and may say no', async () => {
  const said = nova.call('connect_app', { options: ['Notion', 'jira', 'nonsense'], question: 'Where?' });
  const { id, message } = await openAsk('choose');
  assert.deepEqual(
    message.ask.options.map(app => app.name),
    ['Notion', 'Jira'],
  );
  await act(brok, 'app-reply', { id, act: 'pick', app: 'jira' });
  assert.equal((await askCardOf()).picked, true);
  await act(brok, 'app-reply', { id, act: 'back' });
  assert.equal((await askCardOf()).app, null);
  await act(brok, 'app-reply', { id, act: 'no' });
  assert.match(await said, /^The user said not now\. Do not ask again for this job\./);
  assert.deepEqual(await act(brok, 'app-reply', { id, act: 'no' }), {
    error: 'This request is no longer open.',
  });
  assert.match(await nova.call('connect_app', { app: 'Slack' }), /^Brok has no direct sign in for Slack\./);
});

test('a link of your own works without a sign in when it needs none', async () => {
  const link = `${apps.base}/open/mcp`;
  await act(brok, 'app-connect', { link, bots: ['nova'] });
  const [app] = (await act(brok, 'apps')).apps.filter(({ id }) => id.startsWith('own-'));
  assert.equal(app.state, 'in');
  await until(async () => (await appNamed(app.id)).name === 'northwind', 'it takes the name it gives itself');
  await until(() => saved().apps[app.id]?.open === true, 'it is saved');
  assert.deepEqual(await act(brok, 'app-connect', { link: 'http://example.test/mcp' }), {
    error: 'The link has to start with https.',
  });
  assert.deepEqual(await act(brok, 'app-connect', { id: 'nonsense' }), {
    error: 'Brok does not know that app.',
  });
});

test('no key of an app was written to a log, a card or the database', () => {
  const everything = [
    brok.problems.join(''),
    fs.existsSync(process.env.BROK_LOG) ? fs.readFileSync(process.env.BROK_LOG, 'utf8') : '',
    fs.readFileSync(path.join(process.env.BROK_DATA, 'brok-db.json'), 'utf8'),
  ].join('\n');
  assert.ok(!/made-up-(access|refresh)/.test(everything));
});
