import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';

const { existsSync } = fs;
fs.existsSync = file => !String(file).startsWith('/usr/share/dict') && existsSync(file);
syncBuiltinESMExports();
const { calmStart } = await import('../../backend/src/modules/voice/vocabulary.ts');

test('a sentence that goes on starts small on a computer without a word list', () => {
  assert.equal(calmStart('However it works.', 'I think,'), 'however it works.');
  assert.equal(calmStart('Nova knows.', 'I think,'), 'Nova knows.');
  assert.equal(calmStart('However it works.', 'I think.'), 'However it works.');
});
