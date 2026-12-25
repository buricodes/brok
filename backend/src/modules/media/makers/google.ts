import { download, endingOf, jsonOf, postJson, untilReady } from '../answers.ts';
import { encoded, readPicture } from '../pictures.ts';
import { modelOf } from '../settings.ts';
import type { Maker, Shape } from '../types.ts';

interface InlineImage {
  data: string;
  mimeType?: string;
  mime_type?: string;
}
interface ImageAnswer {
  candidates?: {
    finishReason?: string;
    content?: { parts?: { inlineData?: InlineImage; inline_data?: InlineImage }[] };
  }[];
}
interface Sample {
  video?: { uri?: string };
}
interface FilmJob {
  name: string;
  done?: boolean;
  error?: { message: string };
  response?: {
    generateVideoResponse?: { generatedSamples?: Sample[]; raiMediaFilteredReasons?: string[] };
    generatedVideos?: Sample[];
  };
}

const WHO = 'Google';
const HOST = 'https://generativelanguage.googleapis.com/v1beta';
const LOOK_EVERY = 8000;
const SHAPE_WORDS: Record<Shape, string> = {
  square: '',
  landscape: '\nMake it a wide 16:9 image.',
  portrait: '\nMake it a tall 9:16 image.',
};

const signedBy = (key: string) => ({ 'x-goog-api-key': key });

function referencePart(place: string) {
  const picture = readPicture(place);
  return { inline_data: { mime_type: picture.mime, data: encoded(picture) } };
}

export const googleImage: Maker = async ({ prompt, reference }, shape, key) => {
  const text = { text: prompt + (shape ? SHAPE_WORDS[shape] : '') };
  const parts = reference ? [text, referencePart(reference)] : [text];
  const address = `${HOST}/models/${modelOf('google', 'image')}:generateContent`;
  const body = { contents: [{ parts }], generationConfig: { responseModalities: ['IMAGE', 'TEXT'] } };
  const { candidates } = await jsonOf<ImageAnswer>(await postJson(address, signedBy(key), body), WHO);
  const [first] = candidates || [];
  const made = (first?.content?.parts || []).map(part => part.inlineData || part.inline_data).find(Boolean);
  if (!made)
    throw new Error(`Google returned no image${first?.finishReason ? ` (${first.finishReason})` : ''}`);
  const mime = made.mimeType || made.mime_type || 'image/png';
  return { buf: Buffer.from(made.data, 'base64'), ext: endingOf(mime, 'png') };
};

function firstFrame(place: string) {
  const picture = readPicture(place);
  return { bytesBase64Encoded: encoded(picture), mimeType: picture.mime };
}

function finishedJob(name: string, key: string) {
  const headers = { ...signedBy(key), 'content-type': 'application/json' };
  const look = async () => {
    const job = await jsonOf<FilmJob>(await fetch(`${HOST}/${name}`, { headers }), WHO);
    if (job.error) throw new Error(`Google: ${job.error.message}`);
    return job.done ? job : null;
  };
  return untilReady(look, { who: WHO, every: LOOK_EVERY });
}

function filmAddress({ response }: FilmJob) {
  const made = response?.generateVideoResponse;
  const sample = made?.generatedSamples?.[0] || response?.generatedVideos?.[0];
  if (sample?.video?.uri) return sample.video.uri;
  const reasons = made?.raiMediaFilteredReasons;
  throw new Error(`Google returned no video${reasons ? `: ${reasons.join(' ')}` : ''}`);
}

export const googleVideo: Maker = async ({ prompt, image }, shape, key) => {
  const instance = { prompt, ...(image ? { image: firstFrame(image) } : {}) };
  const address = `${HOST}/models/${modelOf('google', 'video')}:predictLongRunning`;
  const parameters = { aspectRatio: shape === 'portrait' ? '9:16' : '16:9' };
  const body = { instances: [instance], parameters };
  const started = await jsonOf<FilmJob>(await postJson(address, signedBy(key), body), WHO);
  const job = await finishedJob(started.name, key);
  return { buf: await download(filmAddress(job), signedBy(key)), ext: 'mp4' };
};
