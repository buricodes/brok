import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { useSandbox } from '../helpers/sandbox.mjs';

const box = useSandbox();
const { keepFoldersPrivate } = await import('../../backend/src/lib/platform/onlyMine.ts');

test('other accounts on the computer cannot look into the folders of Brok', () => {
  const open = path.join(box.folder, 'open');
  const missing = path.join(box.folder, 'missing');
  fs.mkdirSync(open, { mode: 0o755 });
  keepFoldersPrivate([open, missing]);
  for (const folder of [open, missing]) assert.equal(fs.statSync(folder).mode & 0o777, 0o700);
});
