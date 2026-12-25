import { download, endingOf, jsonOf, postJson, untilReady } from '../answers.ts';
import { asAddress, readPicture } from '../pictures.ts';
import { chosenModel, modelOf } from '../settings.ts';
import { RATIO } from '../shapes.ts';
import type { Maker, Shape } from '../types.ts';

interface QueuedJob {
  status_url: string;
  response_url: string;
}
interface JobStatus {
  status?: string;
  error?: unknown;
}
interface Answer {
  images?: { url?: string; content_type?: string }[];
  image?: { url?: string };
  video?: { url?: string };
  videos?: { url?: string }[];
}

const WHO = 'fal';
const EDIT_MODEL = 'fal-ai/flux-pro/kontext';
const LONG_FILM_FROM = 7;
const USUAL_LENGTH = 5;
const SIZES: Record<Shape, string> = {
  square: 'square_hd',
  landscape: 'landscape_16_9',
  portrait: 'portrait_16_9',
};

async function run(key: string, model: string, input: object) {
  const signed = { authorization: `Key ${key}` };
  const headers = { ...signed, 'content-type': 'application/json' };
  const queued = await jsonOf<QueuedJob>(
    await postJson(`https://queue.fal.run/${model}`, signed, input),
    WHO,
  );
  await untilReady(
    async () => {
      const { status, error } = await jsonOf<JobStatus>(await fetch(queued.status_url, { headers }), WHO);
      if (status === 'COMPLETED') return true;
      if (status === 'FAILED' || error) throw new Error(`fal: ${error || 'failed'}`);
      return null;
    },
    { who: WHO },
  );
  return jsonOf<Answer>(await fetch(queued.response_url, { headers }), WHO);
}

export const falImage: Maker = async ({ prompt, reference }, shape, key) => {
  const picture = reference ? readPicture(reference) : null;
  const model = picture ? chosenModel('fal.edit') || EDIT_MODEL : modelOf('fal', 'image');
  const basis = picture ? { image_url: asAddress(picture) } : { image_size: SIZES[shape || 'square'] };
  const { images, image } = await run(key, model, { prompt, ...basis });
  const address = images?.[0]?.url || image?.url;
  if (!address) throw new Error('fal returned no image');
  return { buf: await download(address), ext: endingOf(images?.[0]?.content_type || '', 'jpg') };
};

const fromPictureModel = () =>
  chosenModel('fal.imageVideo') || modelOf('fal', 'video').replace('text-to-video', 'image-to-video');

export const falVideo: Maker = async ({ prompt, seconds, image }, shape, key) => {
  const picture = image ? readPicture(image) : null;
  const { video, videos } = await run(key, picture ? fromPictureModel() : modelOf('fal', 'video'), {
    prompt,
    duration: (seconds || USUAL_LENGTH) > LONG_FILM_FROM ? '10' : '5',
    aspect_ratio: RATIO[shape || 'landscape'],
    ...(picture ? { image_url: asAddress(picture) } : {}),
  });
  const address = video?.url || videos?.[0]?.url;
  if (!address) throw new Error('fal returned no video');
  return { buf: await download(address), ext: 'mp4' };
};
