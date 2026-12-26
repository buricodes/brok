import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import { cookie, startFakeBrowser } from '../helpers/fake-browser.mjs';
import { useFakeDocker } from '../helpers/fake-docker.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';
import { until } from '../helpers/talk.mjs';

const GB = 1024 ** 3;
const PORTS = { 'brok-box-nova': 9685, 'brok-box-ada': 9686, 'brok-box-alone': 9687 };
const sandbox = useSandbox({ BROK_BOX_IMAGE: 'made-up-image:1' });
sandbox.writeConfig({ boxes: true, boxMax: 2 });
const bot = (id, more) => ({ id, name: id[0].toUpperCase() + id.slice(1), kind: 1, ...more });
sandbox.writeDatabase({
  agents: { nova: bot('nova'), ada: bot('ada'), alone: bot('alone', { privateLogins: true }) },
  settings: { mainAgentId: 'nova' },
});
os.totalmem = () => 24 * GB;
const docker = useFakeDocker(name => PORTS[name]);
const everyMinute = [];
const realInterval = globalThis.setInterval;
globalThis.setInterval = (work, ms, ...rest) => {
  if (ms !== 60_000) return realInterval(work, ms, ...rest);
  everyMinute.push(work);
  return { unref() {} };
};
const { db } = await import('../../backend/src/lib/store.ts');
const Config = await import('../../backend/src/config/config.ts');
const Computers = await import('../../backend/src/modules/computers/index.ts');
globalThis.setInterval = realInterval;
const browsers = {};
const live = () => [...docker.boxes.keys()].map(name => name.slice('brok-box-'.length));
const minutePasses = async () => {
  for (const work of everyMinute) work();
  await new Promise(resolve => setTimeout(resolve, 200));
};

before(async () => {
  for (const [name, port] of Object.entries(PORTS))
    browsers[name.slice('brok-box-'.length)] = await startFakeBrowser(port);
});
beforeEach(() => {
  docker.asked.length = 0;
});
after(() => Object.values(browsers).forEach(browser => browser.stop()));

test('a computer sleeps until it is needed', async () => {
  assert.deepEqual(await Computers.status('nova'), { state: 'hibernated' });
  assert.equal(await Computers.awake('nova'), 0);
  assert.equal(await Computers.picture('nova'), null);
  assert.deepEqual(docker.took('run'), []);
});

test('a computer starts once, also when asked twice at the same time, with its own disk, the library and nothing open to the network', async () => {
  const asked = await Promise.all([Computers.ensure('nova'), Computers.ensure('nova')]);
  assert.deepEqual(asked, Array(2).fill({ novnc: 1, cdp: 9685 }));
  assert.equal(docker.took('run').length, 1);
  assert.deepEqual(docker.took('network'), [
    ['network', 'create', '--opt', 'com.docker.network.bridge.enable_icc=false', 'brok-computers'],
  ]);
  const [given] = docker.took('run');
  const [browserKey, screenKey, gate] = given.flatMap((word, i) => (given[i - 1] === '-e' ? [word] : []));
  assert.match(browserKey, /^BOX_KEY=[\w-]{43}$/);
  assert.match(screenKey, /^SCREEN_KEY=[\w-]{8}$/);
  assert.match(gate, /^BOX_GATE=import asyncio/);
  const script = given.at(-1);
  assert.match(script, /-passwd "\$\{SCREEN_KEY:\?\}"/);
  assert.deepEqual(given, [
    'run',
    '-d',
    '--name',
    'brok-box-nova',
    '--hostname',
    'brok-box-nova',
    '--shm-size=1g',
    '--memory=2g',
    '--memory-swap=2g',
    '--cpus=2',
    '--label',
    'brok.box=1',
    '--network',
    'brok-computers',
    ...['-e', browserKey, '-e', screenKey, '-e', gate],
    '-p',
    '127.0.0.1::6080',
    '-p',
    '127.0.0.1::9223',
    '-v',
    'brok-box-nova-home:/home/box',
    '-v',
    `${process.env.BROK_LIBRARY}:/home/box/library`,
    ...(process.platform === 'darwin' ? [] : ['--add-host', 'host.docker.internal:host-gateway']),
    ...['--entrypoint', '/usr/bin/tini', 'made-up-image:1', '--', 'bash', '-c', script],
  ]);
  assert.equal(await Computers.awake('nova'), 9685);
  assert.deepEqual(await Computers.status('nova'), {
    state: 'running',
    vncUrl: `http://127.0.0.1:1/vnc.html?autoconnect=1&resize=scale&reconnect=1&show_dot=1&path=websockify#password=${screenKey.split('=')[1]}`,
  });
  assert.equal(String(await Computers.picture('nova')), 'a picture');
});

test('every computer has keys of its own', async () => {
  const { headersFor } = Computers;
  assert.match(headersFor(9685)['x-box-key'], /^[\w-]{43}$/);
  assert.deepEqual(headersFor(4), {});
});

test('a running computer is used again', async () => {
  await Computers.ensure('nova');
  assert.deepEqual(docker.took('run'), []);
});

test('commands and files go to the computer of that Bot only', async () => {
  const answer = await Computers.exec('nova', ['ls'], { input: 'typed', root: true });
  assert.deepEqual(answer, { ok: true, code: 0, out: 'said by the box\n', err: '' });
  assert.deepEqual(docker.asked.at(-1), ['exec', '-i', '-u', '0', 'brok-box-nova', 'ls']);
  assert.equal(docker.started.at(-1).input, 'typed');
  await Computers.exec('nova', ['ls']);
  assert.deepEqual(docker.asked.at(-1), ['exec', 'brok-box-nova', 'ls']);
  await Computers.copyIn('nova', '/a', '/b');
  assert.deepEqual(docker.asked.at(-1), ['cp', '/a', 'brok-box-nova:/b']);
  await Computers.copyOut('nova', '/a', '/b');
  assert.deepEqual(docker.asked.at(-1), ['cp', 'brok-box-nova:/a', '/b']);
  assert.equal(Computers.shellPrefix('nova'), `${docker.program} exec brok-box-nova bash -lc`);
  assert.equal(Computers.shellPrefix('no/va; rm'), `${docker.program} exec brok-box-novarm bash -lc`);
});

test('the one that rested longest makes room, never one that works', async () => {
  await Computers.ensure('ada');
  assert.deepEqual(live(), ['nova', 'ada']);
  Computers.setBusy(() => ['nova']);
  await Computers.ensure('alone');
  assert.deepEqual(live(), ['nova', 'alone']);
  Computers.setBusy(() => []);
  Computers.hold('nova');
  await Computers.ensure('ada');
  assert.deepEqual(live(), ['nova', 'ada']);
});

test('a login in one computer reaches the others, but not a Bot that keeps its own', async () => {
  browsers.nova.cookies = [cookie('login', 'secret1'), cookie('local', 'x', { domain: 'localhost' })];
  browsers.alone.cookies = [cookie('own', 'private')];
  await Computers.syncLogins();
  assert.equal(browsers.ada.valueOf('login'), 'secret1');
  assert.equal(browsers.ada.valueOf('local'), undefined);
  assert.equal(browsers.ada.valueOf('own'), undefined);
  assert.equal(browsers.alone.valueOf('login'), undefined);
});

test('a restart gives a new computer that gets the logins first', async () => {
  browsers.ada.cookies = [];
  browsers.ada.restart();
  assert.deepEqual(await Computers.restart('ada'), { novnc: 1, cdp: 9686 });
  assert.equal(browsers.ada.valueOf('login'), 'secret1');
  assert.deepEqual(docker.took('rm'), [['rm', '-f', 'brok-box-ada']]);
  assert.match(docker.took('exec')[0].at(-1), /^rm -rf ~\/\.chrome\/Default\/Cache /);
});

test('starting afresh clears the disk, step by step', async () => {
  const steps = [];
  const renewal = Computers.renew('ada', { alone: true, onStep: step => steps.push(step) });
  assert.equal(Computers.renew('ada'), renewal);
  assert.equal((await Computers.plan('ada')).step !== '', true);
  await renewal;
  assert.deepEqual(steps, ['close', 'clear', 'new', 'done']);
  assert.equal(db.agents.ada.privateLogins, true);
  assert.deepEqual(docker.took('volume').slice(0, 2), [
    ['volume', 'rm', 'brok-box-ada-home'],
    ['volume', 'inspect', 'brok-box-ada-home'],
  ]);
  assert.deepEqual(await Computers.plan('ada'), { can: true, on: true, shared: false, step: '' });
  assert.throws(() => Computers.renew('nobody'), /not there any more/);
});

test('a disk that cannot be cleared stops the fresh start', async () => {
  docker.keepsVolumes = true;
  await assert.rejects(Computers.renew('ada'), /The old disk could not be cleared/);
  docker.keepsVolumes = false;
  docker.canRun = false;
  await assert.rejects(
    Computers.renew('ada'),
    /a new one did not start\. It starts by itself when Ada needs it/,
  );
  docker.canRun = true;
});

test('every minute stopped computers are cleared away and rested ones sleep', async () => {
  docker.boxes.set('brok-box-ada', false);
  await minutePasses();
  assert.deepEqual(live(), ['nova']);
  const realNow = Date.now;
  Date.now = () => realNow() + 31 * 60_000;
  await minutePasses();
  Date.now = realNow;
  assert.deepEqual(live(), []);
});

test('a Bot that goes takes its computer and disk along', async () => {
  await Computers.ensure('ada');
  await Computers.forgetBot('ada');
  assert.deepEqual(docker.asked.slice(-2), [
    ['rm', '-f', 'brok-box-ada'],
    ['volume', 'rm', 'brok-box-ada-home'],
  ]);
});

test('the image is built once at a time and the state can be asked', async () => {
  const build = Computers.buildImage();
  assert.equal(Computers.buildImage(), build);
  assert.equal(Computers.building(), true);
  await until(() => docker.built, 'the build');
  assert.deepEqual(docker.took('build')[0].slice(0, 3), ['build', '-t', 'made-up-image:1']);
  assert.match(docker.took('build')[0][3], /backend\/box$/);
  docker.built({ out: '' });
  await until(() => !Computers.building(), 'the end of the build');
  const { budget, ...info } = await Computers.info();
  assert.deepEqual(info, {
    dockerInstalled: true,
    dockerRunning: true,
    imageReady: true,
    enabled: true,
    build: 'done',
  });
  const { freeDisk, ...rest } = budget;
  assert.deepEqual(rest, {
    ram: 24,
    auto: 2,
    picked: true,
    max: 2,
    memory: '2g',
    shm: '1g',
    idleMs: 1_800_000,
  });
  assert.equal(await Computers.imageCan('film'), true);
});

test('without an image or with computers switched off, Bots work without one', async () => {
  docker.hasImage = false;
  Computers.available.reset();
  assert.equal(await Computers.available(), false);
  assert.equal(await Computers.ensure('nova'), null);
  assert.equal(await Computers.status('nova', true), null);
  assert.deepEqual(await Computers.plan('nova'), {
    can: false,
    why: 'Docker is not running, so there is no computer to clean. Open Docker and try again.',
  });
  Config.set({ boxes: false });
  docker.asked.length = 0;
  assert.equal(await Computers.ensure('nova'), null);
  assert.deepEqual(docker.asked, []);
  assert.equal((await Computers.plan('nova')).why, 'Bot computers are switched off in Settings.');
});
