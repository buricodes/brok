import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fingerprint } from '../helpers/fingerprint.mjs';
import { startFakeNotch } from '../helpers/fake-notch-app.mjs';
import { openModel, startFakeOllama } from '../helpers/fake-ollama.mjs';
import { failure, useFakePrograms } from '../helpers/fake-programs.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';
import { until } from '../helpers/talk.mjs';

const MAC = process.platform === 'darwin';
const onMac = { skip: !MAC };
const sandbox = useSandbox({ BROK_MEM_GB: '12' });
const openedFile = path.join(sandbox.folder, 'opened');
const claude = path.join(sandbox.folder, 'claude.mjs');
fs.writeFileSync(claude, '#!/usr/bin/env node\nsetTimeout(() => {}, 300);\n', { mode: 0o755 });
const notch = await startFakeNotch();
const ollama = await startFakeOllama(9410, []);
Object.assign(process.env, {
  ...notch.settings,
  BROK_CLAUDE: claude,
  BROK_OPENED: openedFile,
  BROK_OLLAMA: ollama.url,
});

const docker = { isUp: false, hasImage: false, finishBuild: null };
let isSignedIn = false;
const DOCKER = {
  info: () => ({ out: docker.isUp ? '27' : '' }),
  image: () => ({ out: docker.hasImage ? 'abc' : '' }),
  build: () => new Promise(resolve => (docker.finishBuild = resolve)),
};
const programs = useFakePrograms(({ program, given }) => {
  if (program === claude) return { out: JSON.stringify({ loggedIn: isSignedIn, email: 'sam@example.com' }) };
  if (path.basename(program) === 'docker') return DOCKER[given[0]]?.() ?? { out: '' };
  if (program === '/usr/bin/open') return { out: '' };
  return failure(`${program} is not here`);
});
const { OPS } = await import('../../backend/src/modules/welcome/index.ts');
const Rpc = await import('../../backend/src/lib/rpc.ts');
const Config = await import('../../backend/src/config/config.ts');
const { db } = await import('../../backend/src/lib/store.ts');
const Computers = await import('../../backend/src/modules/computers/index.ts');

const itemOf = async (item, brain) => (await OPS.welcome({ brain })).items[item];
const itemWhen = (item, brain, check) =>
  until(async () => {
    const found = await itemOf(item, brain);
    return check(found) && found;
  }, `${item} moved on`);
const isWaiting = at => item => item.job?.state === 'you' && item.job.at === at;
const answer = (item, value) => OPS['welcome-answer']({ item, value });
const opened = () => (fs.existsSync(openedFile) ? fs.readFileSync(openedFile, 'utf8').trim() : '');

before(() => {
  Rpc.handle('BotService/EnsureDefaultMainAgent', () => ({ agentId: 'brok' }));
  db.agents.brok = { id: 'brok', name: 'Brok', kind: 1 };
});
after(() => {
  notch.stop();
  ollama.stop();
});

test('every word of the guide stays as it is', { skip: !MAC || !Computers.installed() }, async () => {
  const pages = await Promise.all(['claude', 'key', 'local'].map(brain => OPS.welcome({ brain })));
  const words = pages.map(({ items }) =>
    Object.entries(items).map(([id, { auto, hand, cmd, note, none, cannot, key, address }]) => [
      id,
      { auto, hand, cmd, note, none, cannot, key, address },
    ]),
  );
  assert.equal(fingerprint(words), 'ffa697028092bc91');
});

test('a sign in that does not finish is told, and one that is there is used', async () => {
  OPS['welcome-run']({ item: 'brain', brain: 'claude' });
  const failed = await itemWhen('brain', 'claude', item => item.job?.state === 'error');
  assert.deepEqual(
    [failed.job.at, failed.job.error],
    [1, 'That sign in did not finish. Press Try again to open the page once more.'],
  );
  isSignedIn = true;
  const page = await OPS['welcome-check']({ item: 'brain', brain: 'claude' });
  assert.deepEqual([page.items.brain.ready, page.items.brain.how], [true, 'Using your Claude plan']);
  OPS['welcome-run']({ item: 'brain', brain: 'claude' });
  await until(() => db.settings.welcomeBrain === 'claude', 'Claude was chosen');
  assert.equal(Config.get().agentMode, 'claude');
});

test('the Mac switches are asked for one after the other', onMac, async () => {
  assert.match((await runToEnd('mac')).job.error, /^The notch app is not running\. Open Brok/);
  const switches = { microphone: 'not-determined', accessibility: 'denied', screen: 'denied' };
  notch.letIn();
  notch.answers = {
    '/permissions': () => switches,
    '/permissions/open': () => {
      if (switches.microphone !== 'granted') switches.microphone = 'granted';
      return {};
    },
  };
  OPS['welcome-run']({ item: 'mac' });
  await itemWhen('mac', '', isWaiting(1));
  answer('mac');
  const warned = await itemWhen('mac', '', item => item.job?.warn);
  assert.equal(warned.job.warn, 'It still looks switched off. Find Brok in the list and switch it on.');
  switches.accessibility = 'granted';
  await itemWhen('mac', '', isWaiting(2));
  answer('mac');
  const again = await itemWhen('mac', '', item => item.job?.warn && isWaiting(2)(item));
  assert.match(again.job.warn, /^Your Mac does not show it as on yet/);
  answer('mac');
  const done = await itemWhen('mac', '', item => item.ready);
  assert.equal(done.after, 'Screen Recording starts to work the next time you open Brok.');
  const asked = notch.asked.map(([address]) => address).filter(address => address.includes('open'));
  assert.deepEqual(asked, [
    '/permissions/open?kind=microphone',
    '/permissions/open?kind=accessibility',
    '/permissions/open?kind=screen',
  ]);
  switches.screen = 'granted';
  assert.equal((await itemOf('mac')).how, 'All three are on');
});

async function runToEnd(item, brain) {
  OPS['welcome-run']({ item, brain });
  return itemWhen(item, brain, found => found.job?.state === 'error');
}

test('Docker is waited for and the computer is built', { skip: !Computers.installed() }, async () => {
  OPS['welcome-run']({ item: 'docker' });
  await until(() => programs.some(({ program }) => program === '/usr/bin/open') || !MAC, 'Docker was opened');
  await until(async () => isWaiting(2)(await itemOf('docker')), 'it waits for the terms', 400);
  answer('docker');
  const warned = await itemWhen('docker', '', item => item.job?.warn);
  assert.equal(warned.job.warn, 'Docker is not running yet. It can take a minute after you accept.');
  docker.isUp = true;
  await until(() => docker.finishBuild, 'the build started');
  assert.equal((await itemOf('docker')).job.at, 3);
  assert.equal(Config.get().boxes, true);
  docker.finishBuild({ error: new Error('no space') });
  const failed = await itemWhen('docker', '', item => item.job?.state === 'error');
  assert.match(failed.job.error, /^The Bots' computer could not be built/);
  docker.hasImage = true;
  const page = await OPS['welcome-check']({ item: 'docker' });
  assert.deepEqual([page.items.docker.ready, page.items.docker.how], [true, 'Every Bot has a computer']);
  assert.equal(db.settings.dockerWasReady, true);
});

test('a model is downloaded, with how far it is, and tried', async () => {
  ollama.state.pull = [{ digest: 'one', total: 1000, completed: 400 }];
  ollama.state.holdsPull = true;
  OPS['welcome-run']({ item: 'brain', brain: 'local' });
  const loading = await itemWhen('brain', 'local', item => item.job?.total);
  assert.deepEqual([loading.job.at, loading.job.done, loading.job.total], [1, 400, 1000]);
  OPS['welcome-stop']({ item: 'brain' });
  assert.equal((await itemOf('brain', 'local')).job, null);
  ollama.state.pull = [{ error: 'broken' }];
  ollama.state.holdsPull = false;
  const failed = await runToEnd('brain', 'local');
  assert.equal(failed.job.error, 'The download stopped. Try again and it carries on where it was.');
  ollama.state.pull = [];
  assert.equal((await runToEnd('brain', 'local')).job.error, 'The model did not arrive. Try again.');
  ollama.state.models = [openModel('qwen3:8b', 5.2e9, ['completion', 'tools'])];
  OPS['welcome-run']({ item: 'brain', brain: 'local' });
  await itemWhen('brain', 'local', item => item.ready);
  assert.deepEqual(
    [Config.get().apiProvider, Config.get().apiModel, db.settings.welcomeBrain],
    ['ollama', 'qwen3:8b', 'local'],
  );
});

test('an address that needs Apple Mail gets its own steps', onMac, async () => {
  const mail = { accounts: [] };
  notch.answers['/mail'] = () => mail;
  OPS['welcome-run']({ item: 'email' });
  await itemWhen('email', '', isWaiting(0));
  answer('email', 'sam@outlook.com');
  const waiting = await itemWhen('email', '', isWaiting(2));
  assert.deepEqual(waiting.auto, [
    'Type your email address',
    'Open Internet Accounts for you',
    'Add sam@outlook.com there, then open the Mail app once',
    'Find it in Mail',
  ]);
  answer('email');
  const warned = await itemWhen('email', '', item => item.job?.warn);
  assert.match(warned.job.warn, /^It is not in the Mail app yet/);
  mail.accounts = [{ id: 'mail1', addresses: ['sam@outlook.com'] }];
  answer('email');
  const done = await itemWhen('email', '', item => item.ready);
  assert.equal(done.how, 'sam@outlook.com');
  await assert.rejects(
    OPS['welcome-save']({ item: 'email', address: 'sam@outlook.com', value: 'secret' }),
    /connects through the Mail app\. Choose “Let Brok do it”\.$/,
  );
});

test('an address with a password gets help with it', async () => {
  OPS['welcome-run']({ item: 'email' });
  await itemWhen('email', '', isWaiting(0));
  answer('email', 'sam@icloud.com');
  const { job } = await itemWhen('email', '', isWaiting(2));
  assert.ok(job.extra.help.length > 0);
  assert.match(opened(), /apple/);
  OPS['welcome-stop']({ item: 'email' });
});

test('the notch says where its panel ends', onMac, async () => {
  notch.answers['/tour'] = () => ({ x: 10, y: 20 });
  assert.deepEqual(await OPS['welcome-notch']({ on: true }), { shown: true, x: 10, y: 20 });
  assert.deepEqual(await OPS['welcome-notch']({ on: false }), { shown: false, x: 10, y: 20 });
});
