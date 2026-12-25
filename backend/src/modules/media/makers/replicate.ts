import { download, jsonOf, postJson, untilReady } from '../answers.ts';
import { asAddress, readPicture } from '../pictures.ts';
import { chosenModel, modelOf } from '../settings.ts';
import { RATIO } from '../shapes.ts';
import type { Maker } from '../types.ts';

interface Prediction {
  status: string;
  error?: unknown;
  urls: { get: string };
  output?: string | string[] | { url?: string };
}

const WHO = 'Replicate';
const HOST = 'https://api.replicate.com/v1';
const EDIT_MODEL = 'black-forest-labs/flux-kontext-pro';
const LOOK_EVERY = 5000;
const FIRST_BYTE = { png: 0x89, webp: 0x52 };

function askFor(model: string, input: object, headers: Record<string, string>) {
  const [owner, rest] = model.split('/');
  const [name, version] = (rest || '').split(':');
  if (version) return postJson(`${HOST}/predictions`, headers, { version, input });
  return postJson(`${HOST}/models/${owner}/${name}/predictions`, headers, { input });
}

function finished(prediction: Prediction) {
  const { status, error } = prediction;
  if (status === 'failed' || status === 'canceled') throw new Error(`Replicate: ${error || status}`);
  return status === 'succeeded' ? prediction : null;
}

function addressIn({ output }: Prediction) {
  if (Array.isArray(output)) return output[0];
  return typeof output === 'object' ? output?.url || output : output;
}

async function run(key: string, model: string, input: object) {
  const signed = { authorization: `Bearer ${key}`, prefer: 'wait=55' };
  const headers = { ...signed, 'content-type': 'application/json' };
  let latest = await jsonOf<Prediction>(await askFor(model, input, signed), WHO);
  const done = await untilReady(
    async () => {
      if (finished(latest)) return latest;
      latest = await jsonOf<Prediction>(await fetch(latest.urls.get, { headers }), WHO);
      return latest.status === 'succeeded' ? latest : null;
    },
    { who: WHO, every: LOOK_EVERY },
  );
  const address = addressIn(done);
  if (!address) throw new Error('Replicate: no output');
  return download(address as string);
}

function endingOf([first]: Buffer) {
  if (first === FIRST_BYTE.png) return 'png';
  return first === FIRST_BYTE.webp ? 'webp' : 'jpg';
}

export const replicateImage: Maker = async ({ prompt, reference }, shape, key) => {
  const picture = reference ? readPicture(reference) : null;
  const model = picture ? chosenModel('replicate.edit') || EDIT_MODEL : modelOf('replicate', 'image');
  const buf = await run(key, model, {
    prompt,
    aspect_ratio: RATIO[shape || 'square'],
    ...(picture ? { input_image: asAddress(picture) } : {}),
  });
  return { buf, ext: endingOf(buf) };
};

export const replicateVideo: Maker = async ({ prompt, image }, shape, key) => {
  const picture = image ? asAddress(readPicture(image)) : null;
  const buf = await run(key, modelOf('replicate', 'video'), {
    prompt,
    aspect_ratio: RATIO[shape || 'landscape'],
    ...(picture ? { first_frame_image: picture, image: picture } : {}),
  });
  return { buf, ext: 'mp4' };
};
