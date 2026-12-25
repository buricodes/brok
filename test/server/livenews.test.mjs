import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { startBrok } from '../helpers/brok.mjs';

const PORT = 9962;
let brok;

before(async () => {
  brok = await startBrok(PORT);
});
after(() => brok.stop());

async function readUntil(reader, words, ms) {
  const decoder = new TextDecoder();
  let heard = '';
  const end = Date.now() + ms;
  while (!heard.includes(words) && Date.now() < end) {
    const wait = new Promise(resolve => setTimeout(resolve, end - Date.now(), { done: true }));
    const { value, done } = await Promise.race([reader.read(), wait]);
    if (done) break;
    heard += decoder.decode(value, { stream: true });
  }
  return heard;
}

test('the window keeps getting news after the first hello', async () => {
  const leaving = new AbortController();
  const { body } = await fetch(`${brok.url}/brok/app/events`, { signal: leaving.signal });
  const reader = body.getReader();
  await readUntil(reader, 'hello', 3000);
  await new Promise(resolve => setTimeout(resolve, 300));
  const made = await fetch(`${brok.url}/brok/app/bot-create`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Moss', shape: 'star', color: 'green' }),
  });
  assert.equal(made.status, 200);
  assert.match(await readUntil(reader, 'roster', 4000), /roster/);
  leaving.abort();
});
