import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { useSandbox } from '../helpers/sandbox.mjs';

const PORT = 9638;
const PHOTO = 'data:image/jpeg;base64,AAAA';
const sandbox = useSandbox({ BROK_PORT: '9639' });
sandbox.writeConfig({
  boxes: false,
  apiProvider: 'custom',
  apiModel: 'eyes',
  apiKey: 'made-up',
  apiBaseUrl: `http://127.0.0.1:${PORT}/v1`,
});
const Pictures = await import('../../backend/src/modules/pictures/index.ts');

const asked = [];
let said;
let status = 200;
const model = http.createServer(async (request, response) => {
  let body = '';
  for await (const part of request) body += part;
  asked.push(JSON.parse(body));
  response.writeHead(status).end(JSON.stringify({ choices: [{ message: { content: said } }] }));
});
before(() => new Promise(resolve => model.listen(PORT, '127.0.0.1', resolve)));
after(() => {
  model.closeAllConnections();
  model.close();
});
const ask = (more = {}) =>
  Pictures.askPhoto({ picture: PHOTO, question: 'What is it?', before: [], ...more });

test('the photo, the pressed spot and what was said before reach the model', async () => {
  said = 'Sure: {"answer":"A tram — line 28.","spot":{"x":0.4,"y":0.6,"size":0.01},"next":["a","b","c","d"]}';
  const answer = await ask({
    at: { x: 0.25, y: 0.5 },
    before: [{ question: 'Where?', answer: 'Lisbon' }],
  });
  assert.deepEqual(answer, {
    answer: 'A tram, line 28.',
    spot: { x: 0.25, y: 0.5, size: 0.1 },
    next: ['a', 'b', 'c'],
  });
  const [picture, words] = asked.at(-1).messages.at(-1).content;
  assert.equal(picture.image_url.url, PHOTO);
  assert.match(words.text, /Asked before: Where\?[\s\S]*Lisbon[\s\S]*25% from the left and 50% from the top/);
});

test('an answer about the whole photo has no spot, a strange one is left out', async () => {
  said = '{"answer":"A square."}';
  assert.deepEqual(await ask(), { answer: 'A square.', next: [] });
  said = '{"answer":"A square.","spot":{"x":7,"y":"no"},"next":"none"}';
  assert.deepEqual(await ask(), { answer: 'A square.', next: [] });
});

test('no answer is a plain problem', async () => {
  for (said of ['I cannot help', '{"answer":""}']) await assert.rejects(ask(), /could not be read just now/);
});

test('a problem that trying again cannot solve says what to do', async () => {
  for (const [code, words] of [
    [429, /used up/],
    [401, /refused/],
    [400, /cannot look at photos/],
    [500, /Try again\.$/],
  ]) {
    status = code;
    await assert.rejects(ask(), words);
  }
  status = 200;
});

test('a photo is saved under its own name and never over another', () => {
  const save = name => Pictures.savePhoto({ picture: 'data:image/png;base64,QUJD', name });
  save('../../tram.jpeg');
  save('../../tram.jpeg');
  const folder = path.join(process.env.HOME, 'Downloads');
  assert.deepEqual(fs.readdirSync(folder).sort(), ['tram 2.png', 'tram.png']);
  assert.equal(fs.readFileSync(path.join(folder, 'tram.png'), 'utf8'), 'ABC');
  assert.throws(() => Pictures.savePhoto({ picture: 'data:image/svg+xml;base64,QUJD', name: 'a' }));
});
