import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { startFakeDeepgram, word } from '../helpers/fake-deepgram.mjs';
import { startFakeNotch } from '../helpers/fake-notch-app.mjs';
import { chatRow } from '../helpers/sandbox.mjs';
import { until } from '../helpers/talk.mjs';

const WebSocket = createRequire(new URL('../../backend/package.json', import.meta.url))('ws');
const VOICES = [
  { canonical_name: 'aura-2-zoe-en', name: 'zoe', languages: ['en-US'], metadata: { accent: 'American' } },
  { canonical_name: 'aura-2-amy-en', name: 'amy', languages: ['en-US'], metadata: { accent: 'American' } },
  { canonical_name: 'aura-2-draco-en', languages: ['en-GB'], metadata: { accent: 'British' } },
  { canonical_name: 'aura-2-luz-es', name: 'luz', languages: ['es'], metadata: {} },
  { canonical_name: 'aura-old-en', name: 'old', languages: ['en'] },
];
const SOUND = Buffer.alloc(48_000, 7);
let brok;
let deepgram;
let mac;
const act = async (name, body = {}) => (await brok.post(`/brok/app/${name}`, body)).json();
const last = part => deepgram.asked.findLast(({ path }) => path.includes(part));

before(async () => {
  [deepgram, mac] = await Promise.all([startFakeDeepgram(), startFakeNotch()]);
  deepgram.answers['/v1/models'] = () => ({ tts: VOICES });
  for (const version of ['v1', 'v2']) deepgram.answers[`/${version}/speak`] = () => SOUND;
  const said = 'We met Kowalczyk at Zarquon. Then Kowalczyk paid.';
  const database = structuredClone(TEAM);
  database.transcripts.nova = [1, 2, 3].map(n =>
    chatRow(`row${n}`, { kind: 'message', role: 'user', content: said }),
  );
  const env = { ...deepgram.settings, ...mac.settings };
  brok = await startBrok(9656, database, env, { deepgramKey: 'made-up', deepgramSpeed: 1.2 });
  mac.letIn();
});
after(async () => {
  await brok.stop();
  deepgram.stop();
  mac.stop();
});

test('speech comes back as raw sound, plain words only', async () => {
  const text = '# Hello\n\nSee **this** at https://example.com/x and `code`';
  const response = await brok.post('/brok/speak', { text });
  assert.equal(response.headers.get('content-type'), 'audio/l16; rate=24000');
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), SOUND);
  const { path: address, query, body } = last('/speak');
  assert.equal(address, '/v2/speak');
  assert.deepEqual(Object.fromEntries(query), {
    model: 'flux-cole-en',
    encoding: 'linear16',
    sample_rate: '24000',
    container: 'none',
    speed: '1.2',
  });
  assert.equal(JSON.parse(body).text, 'Hello. See this at a link and code');
});

test('another voice, an unknown voice and nothing to say', async () => {
  await (await brok.post('/brok/speak', { text: 'Hi', voice: 'aura-2-zoe-en' })).arrayBuffer();
  assert.equal(last('/speak').path, '/v1/speak');
  assert.ok(!last('/speak').query.has('speed'));
  await (await brok.post('/brok/speak', { text: 'Hi', voice: '../../v1/projects' })).arrayBuffer();
  assert.equal(last('/speak').query.get('model'), 'flux-cole-en');
  const silent = await brok.post('/brok/speak', { text: '**' });
  assert.deepEqual([silent.status, await silent.json()], [400, { error: 'Nothing to say' }]);
});

test('a whole message is spoken as one file', async () => {
  const response = await brok.post('/rpc/AiService/TextToSpeech', { text: 'Hello', voiceId: '' });
  const { audio, mimeType, charStartMs, charEndMs } = await response.json();
  assert.deepEqual(
    [audio, mimeType, charStartMs, charEndMs],
    [SOUND.toString('base64'), 'audio/mpeg', [], []],
  );
  assert.equal(last('/speak').query.get('encoding'), 'mp3');
});

test('voices are checked and sorted: usual first, then British, then by name', async () => {
  const { voices } = await (await brok.post('/brok/voice-check', { key: 'another' })).json();
  assert.deepEqual(voices, [
    { id: 'flux-cole-en', name: 'Cole (fastest)', accent: '' },
    { id: 'aura-2-draco-en', name: 'Draco (British)', accent: 'British' },
    { id: 'aura-2-amy-en', name: 'Amy (American)', accent: 'American' },
    { id: 'aura-2-zoe-en', name: 'Zoe (American)', accent: 'American' },
  ]);
  assert.equal(last('/v1/models').headers.authorization, 'Token another');
});

test('a refused key and a service that is down are told apart', async () => {
  assert.deepEqual(await act('audio-service'), { service: 'ok' });
  deepgram.refuses = true;
  assert.deepEqual(await act('audio-service'), { service: 'refused' });
  const response = await brok.post('/brok/voice-check', { key: 'wrong' });
  assert.match((await response.json()).error, /did not accept this key/);
  deepgram.refuses = false;
  const { '/v1/projects': projects } = deepgram.answers;
  deepgram.answers['/v1/projects'] = () => undefined;
  assert.deepEqual(await act('audio-service'), { service: 'down' });
  const down = await brok.post('/brok/voice-check', { key: 'fine' });
  assert.equal((await down.json()).error, 'Deepgram 500: it fell over');
  deepgram.answers['/v1/projects'] = projects;
});

test('a recording is written down', async () => {
  const words = { transcript: '  Hello   there ' };
  deepgram.answers['/v1/listen'] = () => ({ results: { channels: [{ alternatives: [words] }] } });
  const hear = async more => {
    const body = {
      audio: Buffer.from('sound').toString('base64'),
      mimeType: 'audio/webm;codecs=opus',
      ...more,
    };
    const { text } = await (await brok.post('/rpc/AiService/TranscribeAudio', body)).json();
    return [text, last('/v1/listen')];
  };
  const [text, any] = await hear({});
  assert.equal(text, 'Hello there');
  assert.deepEqual([any.headers['content-type'], String(any.body)], ['audio/webm', 'sound']);
  assert.equal(any.query.get('detect_language'), 'true');
  assert.deepEqual(any.query.getAll('keyterm').sort(), ['Brok', 'Kowalczyk', 'Launch', 'Nova']);
  const [, german] = await hear({ language: 'de-DE' });
  assert.deepEqual([german.query.get('language'), german.query.getAll('keyterm')], ['de', []]);
});

const dictate = (headers = {}, address = '/brok/stt-live?agent=nova') => {
  const client = new WebSocket(brok.url.replace('http', 'ws') + address, { headers });
  return new Promise((resolve, reject) => {
    client.once('open', () => resolve(client));
    client.once('error', reject);
  });
};

test('live dictation passes sound and words on, in order', async () => {
  const client = await dictate();
  const heard = [];
  client.on('message', data => heard.push(JSON.parse(data)));
  for (const level of [1, 2, 3]) client.send(Buffer.alloc(320, level));
  const line = await until(() => deepgram.lines[0], 'Deepgram was called');
  await until(() => line.sound.length === 3, 'the sound arrived');
  assert.deepEqual(
    line.sound.map(piece => piece[0]),
    [1, 2, 3],
  );
  assert.equal(line.key, 'token, made-up');
  assert.deepEqual(line.asked.getAll('keyterm'), ['Brok', 'Nova', 'Launch', 'Kowalczyk', 'Zarquon']);
  line.say([word('Hello', 0)], { final: false });
  line.say([word('Hello', 0)]);
  client.send('{"type":"Finalize"}');
  await until(() => heard.length === 3, 'the words arrived');
  assert.deepEqual(
    heard.map(news => [news.is_final, news.from_finalize]),
    [
      [false, false],
      [true, false],
      [true, true],
    ],
  );
  client.close();
  await until(() => line.orders.includes('CloseStream'), 'the line is closed');
});

test('a lost line closes the dictation', async () => {
  const client = await dictate();
  const line = await until(() => deepgram.lines[1], 'Deepgram was called');
  const closed = new Promise(resolve => client.once('close', resolve));
  line.cut();
  await closed;
});

test('dictation is refused for other websites and other addresses', async () => {
  await assert.rejects(dictate({ origin: 'https://evil.example' }), /403/);
  await assert.rejects(dictate({}, '/brok/other'), /403/);
});

test('devices are chosen by name, and only what is known is kept', async () => {
  assert.deepEqual(await act('audio'), {
    mic: null,
    speaker: null,
    follow: true,
    quiet: true,
    writes: true,
    talks: true,
    mac: process.platform === 'darwin',
  });
  const chosen = await act('audio-set', {
    mic: { name: 'Desk', more: 1 },
    follow: 'yes',
    quiet: false,
    other: 1,
  });
  assert.deepEqual([chosen.mic, chosen.follow, chosen.quiet], [{ name: 'Desk', usual: '' }, true, false]);
  const config = JSON.parse(fs.readFileSync(path.join(process.env.BROK_DATA, 'config.json'), 'utf8'));
  assert.deepEqual(config.audio, {
    mic: { name: 'Desk', usual: '' },
    speaker: null,
    follow: true,
    quiet: false,
  });
  assert.equal((await act('audio-set', { mic: null })).mic, null);
});

test('levels are asked from the Mac', { skip: process.platform !== 'darwin' }, async () => {
  assert.deepEqual(await act('audio-devices'), { devices: [] });
  assert.deepEqual(await act('audio-level', { side: 'mic', name: 'Desk', level: 0.5 }), { ok: false });
  mac.answers['/sound'] = given => (given.side ? { ok: true } : { devices: [{ name: 'Desk' }] });
  assert.deepEqual(await act('audio-devices'), { devices: [{ name: 'Desk' }] });
  assert.deepEqual(await act('audio-level', { side: 'x', name: 'Desk', level: 'loud' }), { ok: true });
  assert.deepEqual(mac.asked.at(-1), ['/sound', { side: 'speaker', name: 'Desk', level: 0 }]);
});

test('pictures of voices are served from the disk and only for real names', async () => {
  const folder = path.join(process.env.BROK_DATA, 'voice-faces');
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, 'aura-2-zoe-en.jpg'), 'picture');
  const found = await brok.get('/brok/voice-face?id=aura-2-zoe-en');
  assert.deepEqual([found.headers.get('content-type'), await found.text()], ['image/jpeg', 'picture']);
  for (const id of ['', '../config', 'aura-2-amy-en']) {
    const missing = await brok.get(`/brok/voice-face?id=${id}`);
    assert.deepEqual([missing.status, missing.headers.get('cache-control')], [404, 'no-store']);
  }
});

test('the notch learns whether live dictation works', async () => {
  const answer = await (await brok.get('/brok/stt-token')).json();
  assert.deepEqual(answer, { live: true, able: true, relaxed: true });
  assert.deepEqual(await (await brok.post('/brok/speak-warm')).json(), { ok: true });
  assert.deepEqual(
    brok.problems.filter(line => !line.startsWith('refused')),
    [],
  );
});
