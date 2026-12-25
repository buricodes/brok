import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { useFakePrograms } from '../helpers/fake-programs.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';

const { folder } = useSandbox({ BROK_NOTCH_URL: 'http://127.0.0.1:1' });
const started = useFakePrograms(() => ({ out: '' }));
const { runsWhenOpened } = await import('../../backend/src/lib/platform.ts');
const { FILES } = await import('../../backend/src/app/window/actions/files.ts');
const isMac = process.platform === 'darwin';

function file(name, mode = 0o644) {
  const full = path.join(process.env.HOME, 'Brok', name);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, 'words');
  fs.chmodSync(full, mode);
  return full;
}

test('files that run when opened are told apart from files to look at', () => {
  for (const name of ['a.command', 'b.SH', 'c.terminal', 'd.pkg', 'e.inetloc', 'f.py'])
    assert.equal(runsWhenOpened(file(name)), true, name);
  assert.equal(runsWhenOpened(file('program', 0o755)), true);
  for (const name of ['a.pdf', 'b.md', 'c.html', 'plain'])
    assert.equal(runsWhenOpened(file(name)), false, name);
  const link = path.join(folder, 'report.pdf');
  fs.symlinkSync(file('hidden.command'), link);
  assert.equal(runsWhenOpened(link), true);
});

test('a click opens a document and only shows a program in Finder', { skip: !isMac }, () => {
  const report = file('report.pdf');
  const script = file('report.command');
  FILES.reveal({ path: report, open: true });
  assert.deepEqual(started.at(-1).given, [report]);
  FILES.reveal({ path: script, open: true });
  assert.deepEqual(started.at(-1).given, ['-R', script]);
});
