import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { useSandbox } from '../helpers/sandbox.mjs';

const box = useSandbox();
const { shellThatHides } = await import('../../backend/src/modules/privacy/index.ts');
const shell = shellThatHides();
const work = path.join(box.folder, 'bots/nova');
fs.mkdirSync(work, { recursive: true });
fs.writeFileSync(path.join(work, '.env'), 'API_KEY=made-up-1234\nPORT=3000\n');

function run(command, more = {}) {
  const place = path.join(box.folder, 'cwd');
  const { status, stdout, stderr } = spawnSync(
    shell,
    [`eval '${command}' < /dev/null && pwd -P >| '${place}'`],
    {
      cwd: work,
      encoding: 'utf8',
      env: { ...process.env, ...more },
    },
  );
  return { status, stdout, stderr };
}

test('the output of a failed command is cleaned, and its exit code stays', () => {
  const { status, stdout } = run('cat .env; echo problem >&2; exit 3');
  assert.equal(status, 3);
  assert.equal(stdout, 'API_KEY=[hidden by Brok]\nPORT=3000\nproblem\n');
});

test('a key in the environment of the Bot is hidden', () => {
  assert.equal(run('echo $SHOP_TOKEN', { SHOP_TOKEN: 'made-up-9876' }).stdout, '[hidden by Brok]\n');
});

test('a program left running does not hold the command up, and long output arrives whole', () => {
  const file = path.join(box.folder, 'output.txt');
  const output = fs.openSync(file, 'w');
  const startedAt = Date.now();
  spawnSync(shell, ["eval '(sleep 5; echo later) & echo now' && pwd -P >| /dev/null"], {
    stdio: ['ignore', output, output],
  });
  assert.ok(Date.now() - startedAt < 4000);
  assert.equal(fs.readFileSync(file, 'utf8'), 'now\n');
  assert.equal(run('seq 1 50000').stdout.split('\n').length, 50001);
});

test('what is not a command of the Bot runs untouched', () => {
  const { stdout, stderr } = spawnSync(shell, ['echo out; echo err >&2'], { encoding: 'utf8' });
  assert.deepEqual([stdout, stderr], ['out\n', 'err\n']);
});
