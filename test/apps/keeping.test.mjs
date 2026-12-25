import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { startFakeApps } from '../helpers/fake-app.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';

const HOUR = 3600_000;
const APPS_PORT = 9510;
const base = `http://127.0.0.1:${APPS_PORT}`;
const sandbox = useSandbox({ BROK_APPS_TEST: base });
const connected = (id, name, more = {}) => ({
  id,
  name,
  url: `${base}/${id}/mcp`,
  at: 1,
  bots: ['nova'],
  ...more,
});
sandbox.writeDatabase({
  agents: {
    brok: { id: 'brok', name: 'Brok', kind: 1 },
    nova: { id: 'nova', name: 'Nova', kind: 1, access: 'ask' },
    dash: { id: 'dash', name: 'Dash', kind: 1 },
  },
  settings: { mainAgentId: 'brok' },
  transcripts: { brok: [], nova: [], dash: [] },
  apps: {
    'own-shop': connected('own-shop', 'Shop', { url: `${base}/open/mcp`, open: true }),
    linear: connected('linear', 'Linear'),
    todoist: connected('todoist', 'Todoist'),
    clickup: connected('clickup', 'ClickUp'),
    notion: connected('notion', 'Notion', { out: true }),
  },
});
const { db } = await import('../../backend/src/lib/store.ts');
const Vault = await import('../../backend/src/modules/apps/vault.ts');
const Attention = await import('../../backend/src/modules/approvals/attention.ts');
const Apps = await import('../../backend/src/modules/apps/index.ts');

const signIn = ({ access, refresh = '', age = 0 }) => ({
  client: { id: 'made-up-client', secret: '', how: 'none' },
  token: `${base}/token`,
  revoke: `${base}/revoke`,
  resource: `${base}/resource`,
  access,
  refresh,
  until: 0,
  at: Date.now() - age,
});
let apps;

before(async () => {
  apps = await startFakeApps(APPS_PORT);
});
after(() => apps.close());

test('what is looked at for a page or a watch is only read', async () => {
  assert.deepEqual(await Apps.look('nova', { app: 'own-shop', tool: 'list_notes', exact: true }), {
    id: 'own-shop',
    name: 'Shop',
    text: 'two notes [[image:/etc/passwd]]',
    data: null,
  });
  await assert.rejects(Apps.look('nova', { app: 'Shop', tool: 'fail' }), /^Error: no such folder$/);
  await assert.rejects(
    Apps.look('nova', { app: 'Shop', tool: 'createNote' }),
    /^Error: Only a tool that just reads can be used for watching\.$/,
  );
  await assert.rejects(Apps.look('nova', { app: 'Shop', tool: 'x' }), /Shop has no tool called x\./);
  assert.deepEqual(
    apps.calls.map(({ name }) => name),
    ['list_notes', 'fail'],
  );
});

test('the rules of the user count for looking too', async () => {
  const setRule = rule => Apps.OPS['app-rule']({ id: 'own-shop', bot: 'nova', tools: ['list_notes'], rule });
  await setRule('ask');
  await assert.rejects(
    Apps.look('nova', { app: 'Shop', tool: 'list_notes' }),
    /^Error: The user wants to be asked each time before you use this in Shop, so it cannot run by itself\.$/,
  );
  await setRule('never');
  await assert.rejects(Apps.look('nova', { app: 'Shop', tool: 'list_notes' }), /set this to never for you/);
  await setRule('always');
  await assert.rejects(
    Apps.look('dash', { app: 'Shop', tool: 'list_notes' }),
    /^Error: The user has not let you use Shop\. Use connect_app to ask\.$/,
  );
});

test('blocking a whole app in the settings of a Bot blocks every tool, until one is chosen', async () => {
  db.agents.nova.blockedTools = ['mcp__own-shop', 'Bash'];
  await assert.rejects(Apps.look('nova', { app: 'Shop', tool: 'list_notes' }), /set this to never for you/);
  const { rules } = await Apps.OPS['app-rule']({
    id: 'own-shop',
    bot: 'nova',
    tools: ['list_notes'],
    rule: 'always',
  });
  assert.deepEqual(rules.nova, {
    list_notes: 'always',
    createNote: 'never',
    show_picture: 'never',
    fail: 'never',
  });
  assert.deepEqual(db.agents.nova.blockedTools, ['Bash']);
});

test('a sign in is renewed before it gets old, and a lost one is noticed', async () => {
  apps.refresh.add('made-up-refresh-old');
  Vault.write('linear', signIn({ access: 'young', refresh: 'made-up-refresh-young', age: HOUR }));
  Vault.write('todoist', signIn({ access: 'old', refresh: 'made-up-refresh-old', age: 21 * HOUR }));
  await Apps.keepIn();
  assert.equal(apps.renewals, 1);
  assert.equal(Vault.read('linear').access, 'young');
  assert.equal(Vault.read('todoist').access, 'made-up-access-1');
  assert.ok(Date.now() - Vault.read('todoist').at < HOUR);
  assert.deepEqual(['linear', 'notion', 'nothing'].map(Apps.appState), ['in', 'out', 'gone']);

  Vault.write('linear', signIn({ access: 'old', refresh: 'ended', age: 21 * HOUR }));
  Vault.write('clickup', { ...signIn({ access: 'old' }), until: Date.now() - HOUR });
  await Apps.keepIn();
  assert.deepEqual(['linear', 'todoist', 'clickup'].map(Apps.appState), ['out', 'in', 'out']);
  assert.equal(Vault.read('linear'), null);
  const alerts = Attention.recentAlerts(0);
  assert.deepEqual(
    alerts.map(({ title, message, level }) => ({ title, message, level })),
    [
      {
        title: 'Linear signed you out',
        message: 'Sign in again in Settings, Apps, so your Bots can use Linear.',
        level: 'attention',
      },
    ],
  );
});

test('a Bot is told which apps it has', () => {
  assert.match(
    Apps.promptNote('nova'),
    /^Apps the user signed in to and lets you use: Shop, Todoist\. See what one can do with app_tools, then use it with use_app\. When a job truly needs an app/,
  );
  assert.match(Apps.promptNote('dash'), /^When a job truly needs an app/);
});

test('a question about an app ends with the job of the Bot', async () => {
  const ask = Apps.TOOLS.find(tool => tool.name === 'connect_app').run;
  const first = ask('dash', { app: 'notion' });
  const second = ask('dash', { app: 'notion', why: 'To read.' });
  assert.equal(await first, 'Replaced by a newer request.');
  const [waiting] = Attention.listPending();
  assert.deepEqual(
    [waiting.kind, waiting.summary, waiting.said],
    ['app', 'To read.', 'Hey, Dash would like to use Notion. You can let it in from its chat.'],
  );
  Apps.cancel('dash');
  assert.equal(await second, 'No longer needed.');
  assert.deepEqual(Attention.listPending(), []);
});
