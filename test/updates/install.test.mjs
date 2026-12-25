import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import childProcess from 'node:child_process';
import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import { syncBuiltinESMExports } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useSandbox } from '../helpers/sandbox.mjs';
import { until } from '../helpers/talk.mjs';

const skip = process.platform === 'darwin' ? false : 'Only the Mac app is recognised by its folder';
const sandbox = useSandbox({ BROK_REPO: 'made-up/brok', ELECTRON_RUN_AS_NODE: '1' });
const INSTALLER = path.resolve(import.meta.dirname, '../../install.sh');
const PACKAGE = crypto.randomBytes(300_000);
const pair = () => crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const brok = pair();
const script = fs
  .readFileSync(INSTALLER, 'utf8')
  .replace(
    /PUBLIC_KEY='[^']+'/,
    `PUBLIC_KEY='${brok.publicKey.export({ type: 'spki', format: 'pem' }).trim()}'`,
  );
const readFile = fs.readFileSync;
fs.readFileSync = (file, ...more) => (String(file).endsWith('install.sh') ? script : readFile(file, ...more));

const started = [];
childProcess.spawn = (program, options, settings) => {
  const installer = Object.assign(new EventEmitter(), { unref: () => {} });
  started.push({ program, options, settings, installer });
  return installer;
};
syncBuiltinESMExports();

let site;
const asked = [];
const server = http.createServer((request, response) => {
  asked.push({ address: request.url, range: request.headers.range });
  if (request.url.endsWith('.sig')) return response.end(site.signature);
  site.answer(request, response);
});
await new Promise(ready => server.listen(0, '127.0.0.1', ready));
server.unref();
const realFetch = globalThis.fetch;
globalThis.fetch = async (address, options) => {
  if (site.isOffline) throw new TypeError('fetch failed');
  if (address.startsWith('https://api.github.com')) return Response.json({ tag_name: 'v99.0.0' });
  return realFetch(
    address.replace('https://github.com', `http://127.0.0.1:${server.address().port}`),
    options,
  );
};
const wholePackage = (_request, response) => {
  response.setHeader('content-length', PACKAGE.length);
  response.end(PACKAGE);
};

const Updates = await import('../../backend/src/modules/updates/index.ts');
const { db } = await import('../../backend/src/lib/store.ts');
const { DATA, LOGS } = await import('../../backend/src/lib/platform.ts');
const runsFrom = app => {
  process.execPath = path.join(sandbox.folder, app, 'Contents/MacOS/Brok');
};
const progress = () => Updates.state().progress;
const isIn = phase => until(() => progress()?.phase === phase, `the update is in ${phase}`, 300);

beforeEach(() => {
  started.length = asked.length = 0;
  db.update = { latest: '99.0.0' };
  site = {
    signature: crypto.sign('sha256', PACKAGE, brok.privateKey),
    answer: wholePackage,
    isOffline: false,
  };
  Updates.useBusy(() => []);
  fs.rmSync(path.join(DATA, 'update'), { recursive: true, force: true });
  runsFrom('Brok.app');
});
const failInstaller = async () => {
  started[0].installer.emit('exit', 1);
  await isIn('failed');
};

test('only the installed app can be replaced', { skip }, () => {
  runsFrom('Brok copy.app');
  assert.equal(Updates.canInstall(), false);
  runsFrom('Brok.app');
  assert.equal(Updates.canInstall(), true);
});

test('a checked download is handed to the installer once', { skip }, async () => {
  assert.equal(Updates.install().installing, true);
  assert.equal(Updates.install().installing, true);
  await isIn('restart');
  await until(() => started.length, 'the installer started');
  assert.equal(started.length, 1);
  assert.equal(asked[0].address, '/made-up/brok/releases/download/v99.0.0/Brok-mac.zip');
  const [{ program, options, settings }] = started;
  assert.deepEqual([program, options[0], options[1]], ['/bin/bash', '-c', script]);
  const { BROK_REPO, BROK_UPDATE, BROK_DEST, BROK_ZIP_URL, ELECTRON_RUN_AS_NODE } = settings.env;
  assert.deepEqual(
    [BROK_REPO, BROK_UPDATE, BROK_DEST, ELECTRON_RUN_AS_NODE],
    ['made-up/brok', '1', sandbox.folder, undefined],
  );
  assert.deepEqual(readFile(fileURLToPath(BROK_ZIP_URL)), PACKAGE);
  assert.ok(readFile(`${fileURLToPath(BROK_ZIP_URL)}.sig`).length);
  assert.deepEqual([settings.detached, settings.stdio[0]], [true, 'ignore']);
  assert.ok(fs.existsSync(path.join(LOGS, 'update.log')));
  assert.equal(db.update.stage, 'restart');
  await failInstaller();
});

test('an installer that fails says so and can be tried again', { skip }, async () => {
  Updates.install();
  await until(() => started.length, 'the installer started');
  await failInstaller();
  assert.equal(progress().trouble, 'stopped');
  assert.equal(Updates.state().installing, false);
  assert.equal('installing' in db.update, false);
  Updates.install();
  await until(() => started.length === 2, 'the installer started again');
  started[1].installer.emit('exit', 1);
  await isIn('failed');
});

test('a lost connection carries on where it was', { skip }, async () => {
  const half = PACKAGE.length / 2;
  site.answer = (request, response) => {
    if (!request.headers.range) {
      response.setHeader('content-length', PACKAGE.length);
      response.write(PACKAGE.subarray(0, half), () => setTimeout(() => response.destroy(), 100));
      return;
    }
    const from = Number(/\d+/.exec(request.headers.range)[0]);
    response.writeHead(206, {
      'content-range': `bytes ${from}-${PACKAGE.length - 1}/${PACKAGE.length}`,
      'content-length': PACKAGE.length - from,
    });
    response.end(PACKAGE.subarray(from));
  };
  Updates.install();
  await until(() => progress().isOffline, 'the connection is lost');
  assert.equal(progress().phase, 'download');
  assert.equal(progress().percent, 50);
  await until(() => started.length, 'the installer started', 300);
  assert.equal(asked[1].range, `bytes=${half}-`);
  assert.deepEqual(readFile(fileURLToPath(started[0].settings.env.BROK_ZIP_URL)), PACKAGE);
  await failInstaller();
});

test('a file from someone else is thrown away', { skip }, async () => {
  site.signature = crypto.sign('sha256', PACKAGE, pair().privateKey);
  Updates.install();
  await isIn('failed');
  assert.equal(progress().trouble, 'stranger');
  assert.equal(started.length, 0);
  assert.equal(fs.existsSync(path.join(DATA, 'update')), false);
});

test('a page that is not there stops the update', { skip }, async () => {
  site.answer = (_request, response) => response.writeHead(404).end();
  Updates.install();
  await isIn('failed');
  assert.equal(progress().trouble, 'stopped');
});

test('it waits for a working Bot, or for the user to say now', { skip }, async () => {
  let busy = ['Nova'];
  Updates.useBusy(() => busy);
  Updates.install();
  await isIn('wait');
  assert.deepEqual(progress().waitingFor, ['Nova']);
  assert.equal(started.length, 0);
  busy = [];
  await until(() => started.length, 'the installer started', 100);
  await failInstaller();
  started.length = 0;
  busy = ['Nova'];
  Updates.install();
  await isIn('wait');
  Updates.restartNow();
  await until(() => started.length, 'the installer started', 100);
  await failInstaller();
});

test('nothing is replaced when there is nothing newer', { skip }, () => {
  db.update = { latest: Updates.VERSION };
  assert.throws(() => Updates.install(), { message: /already have the latest/ });
});
