import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chooseProvider } from './choose.ts';
import { keyOf } from './keys.ts';
import { falImage, falVideo } from './makers/fal.ts';
import { freeImage } from './makers/free.ts';
import { googleImage, googleVideo } from './makers/google.ts';
import { openaiImage, openaiVideo } from './makers/openai.ts';
import { replicateImage, replicateVideo } from './makers/replicate.ts';
import { PROVIDERS } from './providers.ts';
import { shapeOf } from './shapes.ts';
import type { MadeFile, Maker, MediaRequest, Order } from './types.ts';

const FOLDER = path.join(os.homedir(), 'Brok', 'generated');
const LEAST_BYTES = 1000;

const IMAGE_MAKERS: Record<string, Maker> = {
  free: freeImage,
  openai: openaiImage,
  google: googleImage,
  fal: falImage,
  replicate: replicateImage,
};
const VIDEO_MAKERS: Record<string, Maker> = {
  openai: openaiVideo,
  google: googleVideo,
  fal: falVideo,
  replicate: replicateVideo,
};

function keep({ buf, ext }: MadeFile, prefix: string) {
  if (!buf || buf.length < LEAST_BYTES) throw new Error('The service returned an empty file.');
  fs.mkdirSync(FOLDER, { recursive: true });
  const file = path.join(FOLDER, `${prefix}_${Date.now()}.${ext}`);
  fs.writeFileSync(file, buf);
  return file;
}

export async function image(request: MediaRequest) {
  const prompt = String(request.prompt || '').trim();
  if (!prompt) throw new Error('Describe the image first.');
  const provider = chooseProvider('image', request.provider);
  const isFree = provider === 'free';
  if (isFree && request.reference)
    throw new Error(
      'Editing an image needs a key from OpenAI, Google, fal or Replicate (Settings, Accounts and keys).',
    );
  const order = { ...request, prompt } as Order;
  const made = await IMAGE_MAKERS[provider]!(order, shapeOf(request), isFree ? '' : keyOf(provider));
  return {
    file: keep(made, 'img'),
    provider: isFree ? 'the free image service' : PROVIDERS[provider]!.name,
  };
}

export async function video(request: MediaRequest) {
  const prompt = String(request.prompt || '').trim();
  if (!prompt) throw new Error('Describe the video first.');
  const provider = chooseProvider('video', request.provider);
  const order = { ...request, prompt, seconds: Number(request.seconds) || 0 };
  const made = await VIDEO_MAKERS[provider]!(order, shapeOf(request) || 'landscape', keyOf(provider));
  return { file: keep(made, 'vid'), provider: PROVIDERS[provider]!.name };
}
