import test from 'node:test';
import assert from 'node:assert/strict';
import childProcess from 'node:child_process';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import path from 'node:path';
import { useSandbox } from '../helpers/sandbox.mjs';

const skip = process.platform === 'darwin' ? false : 'Only the Mac app is recognised by its folder';
const sandbox = useSandbox({ BROK_REPO: 'made-up/brok', ELECTRON_RUN_AS_NODE: '1' });
const INSTALLER = path.resolve(import.meta.dirname, '../../install.sh');
const started = [];
childProcess.spawn = (program, options, settings) => {
  started.push({ program, options, settings });
  return { unref: () => started.push('left alone') };
};
syncBuiltinESMExports();
const Updates = await import('../../backend/src/modules/updates/index.ts');
const { db } = await import('../../backend/src/lib/store.ts');
const { LOGS } = await import('../../backend/src/lib/platform.ts');
const runsFrom = app => {
  process.execPath = path.join(sandbox.folder, app, 'Contents/MacOS/Brok');
};

test('only the installed app can be replaced', { skip }, () => {
  runsFrom('Brok copy.app');
  assert.equal(Updates.canInstall(), false);
  runsFrom('Brok.app');
  assert.equal(Updates.canInstall(), true);
});

test('the installer runs on its own and only once', { skip }, () => {
  runsFrom('Brok.app');
  assert.equal(Updates.install().installing, true);
  assert.equal(Updates.install().installing, true);
  assert.equal(started.length, 2);
  const [{ program, options, settings }, left] = started;
  assert.equal(left, 'left alone');
  assert.deepEqual([program, options[0]], ['/bin/bash', '-c']);
  assert.equal(options[1], fs.readFileSync(INSTALLER, 'utf8'));
  const { BROK_REPO, BROK_UPDATE, BROK_DEST, ELECTRON_RUN_AS_NODE } = settings.env;
  assert.deepEqual(
    [BROK_REPO, BROK_UPDATE, BROK_DEST, ELECTRON_RUN_AS_NODE],
    ['made-up/brok', '1', sandbox.folder, undefined],
  );
  assert.deepEqual([settings.detached, settings.stdio[0]], [true, 'ignore']);
  assert.ok(fs.existsSync(path.join(LOGS, 'update.log')));
});

test('an update that hangs can be started again after ten minutes', { skip }, () => {
  started.length = 0;
  db.update.installing = Date.now() - 9 * 60_000;
  Updates.install();
  assert.equal(started.length, 0);
  db.update.installing = Date.now() - 11 * 60_000;
  Updates.install();
  assert.equal(started.length, 2);
});
