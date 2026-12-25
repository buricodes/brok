import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPart } from '../helpers/mac-app.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';

const { folder } = useSandbox();
fs.writeFileSync(path.join(folder, 'window.key'), 'the-key\n');
const { askBrok, showKey } = await loadPart('main/brok/key.ts');
const HOME = 'http://127.0.0.1:8799';

function headersFor(url) {
  let listen;
  showKey({ webRequest: { onBeforeSendHeaders: given => (listen = given) } }, HOME);
  let answered;
  listen({ url, requestHeaders: { accept: '*/*' } }, ({ requestHeaders }) => (answered = requestHeaders));
  return answered;
}

test('only Brok itself is shown the key', () => {
  const withKey = { accept: '*/*', 'x-brok-key': 'the-key' };
  assert.deepEqual(headersFor(`${HOME}/brok/app`), withKey);
  assert.deepEqual(headersFor('ws://127.0.0.1:8799/brok/stt-live'), withKey);
  for (const url of [
    'http://127.0.0.1:87990/x',
    'https://shop.example/',
    'http://127.0.0.1:8799.shop.example/',
  ])
    assert.deepEqual(headersFor(url), { accept: '*/*' });
});

test('questions from the notch carry the key', async t => {
  const fetched = t.mock.method(globalThis, 'fetch', async () => ({}));
  await askBrok(`${HOME}/brok/wake`, { method: 'POST', headers: { 'content-type': 'application/json' } });
  assert.deepEqual(fetched.mock.calls[0].arguments[1], {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-brok-key': 'the-key' },
  });
});
