import test, { afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { useSandbox } from '../helpers/sandbox.mjs';

const sandbox = useSandbox();
const Media = await import('../../backend/src/modules/media/index.ts');
const Config = await import('../../backend/src/config/config.ts');
const BYTES = Buffer.alloc(1200, 7);
const ENCODED = BYTES.toString('base64');
const PICTURE = path.join(sandbox.folder, 'tea.png');
fs.writeFileSync(PICTURE, 'tea');
const AS_ADDRESS = `data:image/png;base64,${Buffer.from('tea').toString('base64')}`;
const realFetch = globalThis.fetch;
let requests = [];

const file = type => new Response(BYTES, { headers: { 'content-type': type } });
const reply = (value, status = 200) => new Response(JSON.stringify(value), { status });
async function bodyOf(options) {
  if (options.body instanceof FormData) {
    const fields = {};
    for (const [name, value] of options.body)
      fields[name] = typeof value === 'string' ? value : `${value.name} ${value.type} ${await value.text()}`;
    return fields;
  }
  return options.body ? JSON.parse(options.body) : undefined;
}
function answerWith(answers) {
  globalThis.fetch = async (url, options = {}) => {
    const body = await bodyOf(options);
    requests.push({
      url: String(url),
      method: options.method || 'GET',
      headers: options.headers || {},
      ...(body ? { body } : {}),
    });
    const [, answer] = answers.find(([part]) => String(url).includes(part)) || [];
    if (!answer) throw new Error(`Nobody answers ${url}`);
    return answer(url);
  };
}
beforeEach(() => {
  requests = [];
  for (const id of Object.keys(Media.PROVIDERS)) Media.storeKey(id, '');
  Config.set({ media: {} });
});
afterEach(() => (globalThis.fetch = realFetch));
const isKept = made => {
  assert.equal(path.dirname(made.file), path.join(process.env.HOME, 'Brok/generated'));
  assert.deepEqual(fs.readFileSync(made.file), BYTES);
};

test('without keys pictures are free and films are not possible', async () => {
  assert.deepEqual(Media.current(), { image: 'free', video: '' });
  assert.equal(Media.state().canEdit, false);
  answerWith([['image.pollinations.ai', () => file('image/webp')]]);
  const made = await Media.image({ prompt: ' a cup & saucer ', width: 2000, height: 100 });
  isKept(made);
  assert.match(made.file, /img_\d+\.webp$/);
  assert.equal(made.provider, 'the free image service');
  assert.match(
    requests[0].url,
    /\/prompt\/a%20cup%20%26%20saucer\?width=1536&height=864&nologo=true&private=true&model=flux&seed=\d+$/,
  );
  await assert.rejects(Media.video({ prompt: 'tea' }), /Video needs a key from/);
  await assert.rejects(Media.image({ prompt: 'tea', reference: PICTURE }), /Editing an image needs a key/);
  await assert.rejects(Media.image({ prompt: ' ' }), /Describe the image first/);
  await assert.rejects(Media.image({ prompt: 'tea', provider: 'fal' }), /No fal key yet/);
  await assert.rejects(Media.image({ prompt: 'tea', provider: 'acme' }), /Unknown provider acme/);
});

test('the size of a free picture follows what was asked', async () => {
  answerWith([['image.pollinations.ai', () => file('image/jpeg')]]);
  const size = async order => {
    await Media.image({ prompt: 'tea', ...order });
    return /width=\d+&height=\d+/.exec(requests.at(-1).url)[0];
  };
  assert.equal(await size({}), 'width=1024&height=1024');
  assert.equal(await size({ aspect: 'Portrait' }), 'width=864&height=1536');
  assert.equal(await size({ aspect: '16:9' }), 'width=1536&height=864');
  assert.equal(await size({ width: 100, height: 100 }), 'width=256&height=256');
});

test('a key is checked, kept, and decides who makes the picture', async () => {
  answerWith([
    ['api.openai.com', () => reply({}, 401)],
    ['generativelanguage', () => reply({})],
  ]);
  await assert.rejects(Media.setKey('openai', 'bad'), /OpenAI did not accept that key/);
  await assert.rejects(Media.setKey('acme', 'x'), /Unknown provider/);
  assert.equal(Media.keyOf('openai'), '');
  const state = await Media.setKey('google', ' good ');
  assert.equal(state.canEdit, true);
  assert.equal(Media.keyOf('google'), 'good');
  assert.deepEqual(requests.at(-1).headers, { 'x-goog-api-key': 'good' });
  assert.deepEqual(Media.current(), { image: 'google', video: 'google' });
  Media.storeKey('openai', 'key');
  assert.deepEqual(Media.current(), { image: 'openai', video: 'google' });
});

test('choices and models are stored, and the usual model is not', () => {
  Media.setPrefs({
    image: 'fal',
    video: 'auto',
    models: { 'openai.image': ' other ', 'fal.image': Media.PROVIDERS.fal.image, 'acme.image': 'x' },
  });
  assert.deepEqual(Config.get().media, { image: 'fal', video: 'auto', models: { 'openai.image': 'other' } });
  assert.deepEqual(Media.modelsOf('openai'), { image: 'other', video: 'sora-2' });
  assert.equal(Media.state().providers[0].imageModel, 'other');
  Media.setPrefs({ models: { 'openai.image': '' } });
  assert.deepEqual(Config.get().media.models, {});
  assert.throws(() => Media.setPrefs({ image: 'acme' }), /Unknown image provider/);
  assert.throws(() => Media.setPrefs({ video: 'free' }), /Unknown video provider/);
});

test('OpenAI makes and changes pictures', async () => {
  Media.storeKey('openai', 'key');
  answerWith([['/images/', () => reply({ data: [{ b64_json: ENCODED }] })]]);
  isKept(await Media.image({ prompt: 'tea', aspect: 'wide' }));
  await Media.image({ prompt: 'warmer', reference: PICTURE });
  assert.deepEqual(requests, [
    {
      url: 'https://api.openai.com/v1/images/generations',
      method: 'POST',
      headers: { authorization: 'Bearer key', 'content-type': 'application/json' },
      body: { model: 'gpt-image-1', prompt: 'tea', size: '1536x1024', n: 1 },
    },
    {
      url: 'https://api.openai.com/v1/images/edits',
      method: 'POST',
      headers: { authorization: 'Bearer key' },
      body: { model: 'gpt-image-1', prompt: 'warmer', size: '1024x1024', image: 'tea.png image/png tea' },
    },
  ]);
  answerWith([['/images/', () => reply({ error: { message: 'No credit' } }, 402)]]);
  await assert.rejects(Media.image({ prompt: 'tea' }), /^Error: OpenAI: No credit$/);
  answerWith([['/images/', () => reply({})]]);
  await assert.rejects(Media.image({ prompt: 'tea' }), /OpenAI returned no image/);
});

test('OpenAI makes films, in the nearest length it knows', async () => {
  Media.storeKey('openai', 'key');
  answerWith([
    ['/content', () => file('video/mp4')],
    ['/v1/videos', () => reply({ id: 'v1', status: 'completed' })],
  ]);
  const made = await Media.video({ prompt: 'tea', seconds: '11', aspect: 'tall', image: PICTURE });
  isKept(made);
  assert.match(made.file, /vid_\d+\.mp4$/);
  assert.equal(made.provider, 'OpenAI');
  assert.deepEqual(requests[0].body, {
    model: 'sora-2',
    prompt: 'tea',
    seconds: '12',
    size: '720x1280',
    input_reference: 'tea.png image/png tea',
  });
  assert.deepEqual(
    requests.map(request => request.url.replace('https://api.openai.com', '')),
    ['/v1/videos', '/v1/videos/v1', '/v1/videos/v1/content'],
  );
  answerWith([
    ['/v1/videos', () => reply({ id: 'v1', status: 'failed', error: { message: 'Not allowed' } })],
  ]);
  await assert.rejects(Media.video({ prompt: 'tea' }), /OpenAI: Not allowed/);
});

test('Google makes pictures and films', async () => {
  Media.storeKey('google', 'key');
  const parts = [{ text: 'here' }, { inlineData: { mimeType: 'image/jpeg', data: ENCODED } }];
  answerWith([
    [':generateContent', () => reply({ candidates: [{ content: { parts } }] })],
    [':predictLongRunning', () => reply({ name: 'operations/1' })],
    [
      'operations/1',
      () =>
        reply({
          done: true,
          response: {
            generateVideoResponse: { generatedSamples: [{ video: { uri: 'https://files.example/film' } }] },
          },
        }),
    ],
    ['files.example', () => file('video/mp4')],
  ]);
  const picture = await Media.image({ prompt: 'tea', aspect: 'tall', reference: PICTURE });
  isKept(picture);
  assert.match(picture.file, /\.jpg$/);
  assert.deepEqual(requests[0].body, {
    contents: [
      {
        parts: [
          { text: 'tea\nMake it a tall 9:16 image.' },
          { inline_data: { mime_type: 'image/png', data: Buffer.from('tea').toString('base64') } },
        ],
      },
    ],
    generationConfig: { responseModalities: ['IMAGE', 'TEXT'] },
  });
  isKept(await Media.video({ prompt: 'tea', image: PICTURE }));
  assert.deepEqual(requests[1].body, {
    instances: [
      {
        prompt: 'tea',
        image: { bytesBase64Encoded: Buffer.from('tea').toString('base64'), mimeType: 'image/png' },
      },
    ],
    parameters: { aspectRatio: '16:9' },
  });
  assert.deepEqual(requests.at(-1).headers, { 'x-goog-api-key': 'key' });
  answerWith([[':generateContent', () => reply({ candidates: [{ finishReason: 'SAFETY' }] })]]);
  await assert.rejects(Media.image({ prompt: 'tea' }), /Google returned no image \(SAFETY\)/);
  const filtered = { generateVideoResponse: { raiMediaFilteredReasons: ['One.', 'Two.'] } };
  answerWith([
    [':predictLongRunning', () => reply({ name: 'operations/1' })],
    ['operations/1', () => reply({ done: true, response: filtered })],
  ]);
  await assert.rejects(Media.video({ prompt: 'tea' }), /Google returned no video: One\. Two\./);
});

test('fal makes pictures and films in its queue', async () => {
  Media.storeKey('fal', 'key');
  answerWith([
    [
      'queue.fal.run',
      () => reply({ status_url: 'https://fal.example/s', response_url: 'https://fal.example/r' }),
    ],
    ['fal.example/s', () => reply({ status: 'COMPLETED' })],
    [
      'fal.example/r',
      () =>
        reply({
          images: [{ url: 'https://files.example/a', content_type: 'image/png' }],
          video: { url: 'https://files.example/a' },
        }),
    ],
    ['files.example', () => file('image/png')],
  ]);
  assert.match((await Media.image({ prompt: 'tea' })).file, /\.png$/);
  await Media.image({ prompt: 'tea', reference: PICTURE });
  await Media.video({ prompt: 'tea', seconds: 8 });
  await Media.video({ prompt: 'tea', image: PICTURE, aspect: 'tall' });
  const sent = requests.filter(request => request.method === 'POST');
  assert.deepEqual(
    sent.map(({ url, body }) => [url.replace('https://queue.fal.run/fal-ai/', ''), body]),
    [
      ['flux-pro/v1.1', { prompt: 'tea', image_size: 'square_hd' }],
      ['flux-pro/kontext', { prompt: 'tea', image_url: AS_ADDRESS }],
      ['kling-video/v2.1/standard/text-to-video', { prompt: 'tea', duration: '10', aspect_ratio: '16:9' }],
      [
        'kling-video/v2.1/standard/image-to-video',
        { prompt: 'tea', duration: '5', aspect_ratio: '9:16', image_url: AS_ADDRESS },
      ],
    ],
  );
  assert.equal(sent[0].headers.authorization, 'Key key');
  answerWith([
    ['queue.fal.run', () => reply({ status_url: 'https://fal.example/s' })],
    ['fal.example/s', () => reply({ status: 'FAILED' })],
  ]);
  await assert.rejects(Media.image({ prompt: 'tea' }), /fal: failed/);
});

test('Replicate runs a model, or one version of it', async () => {
  Media.storeKey('replicate', 'key');
  answerWith([
    ['api.replicate.com', () => reply({ status: 'succeeded', output: ['https://files.example/a'] })],
    ['files.example', () => file('image/png')],
  ]);
  assert.match((await Media.image({ prompt: 'tea', aspect: 'wide' })).file, /\.jpg$/);
  Media.setPrefs({ models: { 'replicate.video': 'acme/film:abc' } });
  await Media.video({ prompt: 'tea', image: PICTURE });
  const sent = requests.filter(request => request.method === 'POST');
  assert.deepEqual(
    sent.map(({ url, body }) => [url, body]),
    [
      [
        'https://api.replicate.com/v1/models/black-forest-labs/flux-1.1-pro/predictions',
        { input: { prompt: 'tea', aspect_ratio: '16:9' } },
      ],
      [
        'https://api.replicate.com/v1/predictions',
        {
          version: 'abc',
          input: { prompt: 'tea', aspect_ratio: '16:9', first_frame_image: AS_ADDRESS, image: AS_ADDRESS },
        },
      ],
    ],
  );
  assert.equal(sent[0].headers.prefer, 'wait=55');
  answerWith([['api.replicate.com', () => reply({ status: 'failed', error: 'Too busy' })]]);
  await assert.rejects(Media.image({ prompt: 'tea' }), /Replicate: Too busy/);
});

test('an empty file is not kept', async () => {
  answerWith([['image.pollinations.ai', () => new Response('small')]]);
  await assert.rejects(Media.image({ prompt: 'tea' }), /returned an empty file/);
});
