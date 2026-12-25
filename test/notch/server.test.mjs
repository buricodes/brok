import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { loadPart } from '../helpers/mac-app.mjs';

const { readText } = await loadPart('main/lib/http.ts');

test('a letter that arrives in two pieces stays whole', async () => {
  const words = Buffer.from('café 你好');
  const pieces = [...words].map(byte => Buffer.from([byte]));
  assert.equal(await readText(Readable.from(pieces)), 'café 你好');
});
