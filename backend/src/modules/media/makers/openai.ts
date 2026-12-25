import { download, jsonOf, postJson, untilReady } from '../answers.ts';
import { attach, readPicture } from '../pictures.ts';
import { modelOf } from '../settings.ts';
import type { Maker, Order, Shape } from '../types.ts';

interface Images {
  data?: { b64_json?: string; url?: string }[];
}
interface Film {
  id: string;
  status: string;
  error?: { message?: string };
}

const WHO = 'OpenAI';
const HOST = 'https://api.openai.com/v1';
const SIZES: Record<Shape, string> = { square: '1024x1024', landscape: '1536x1024', portrait: '1024x1536' };
const LENGTHS = [4, 8, 12];
const USUAL_LENGTH = 8;
const LOOK_EVERY = 6000;

const signedBy = (key: string) => ({ authorization: `Bearer ${key}` });
const postForm = (address: string, key: string, fields: Record<string, string>, picture?: PictureField) => {
  const body = new FormData();
  for (const [name, value] of Object.entries(fields)) body.append(name, value);
  if (picture) attach(body, picture.field, readPicture(picture.place));
  return fetch(`${HOST}${address}`, { method: 'POST', headers: signedBy(key), body });
};
interface PictureField {
  field: string;
  place: string;
}

function askForImage({ prompt, reference }: Order, size: string, key: string) {
  const model = modelOf('openai', 'image');
  if (reference)
    return postForm('/images/edits', key, { model, prompt, size }, { field: 'image', place: reference });
  return postJson(`${HOST}/images/generations`, signedBy(key), { model, prompt, size, n: 1 });
}

export const openaiImage: Maker = async (order, shape, key) => {
  const answer = await jsonOf<Images>(await askForImage(order, SIZES[shape || 'square'], key), WHO);
  const made = answer.data?.[0];
  if (made?.b64_json) return { buf: Buffer.from(made.b64_json, 'base64'), ext: 'png' };
  if (made?.url) return { buf: await download(made.url), ext: 'png' };
  throw new Error('OpenAI returned no image');
};

function nearestLength(seconds: number) {
  const distance = (length: number) => Math.abs(length - seconds);
  return LENGTHS.reduce((best, length) => (distance(length) < distance(best) ? length : best), USUAL_LENGTH);
}

async function finishedFilm(id: string, key: string) {
  const film = await jsonOf<Film>(await fetch(`${HOST}/videos/${id}`, { headers: signedBy(key) }), WHO);
  if (film.status === 'failed') throw new Error(`OpenAI: ${film.error?.message || 'video failed'}`);
  return film;
}

export const openaiVideo: Maker = async ({ prompt, seconds, image }, shape, key) => {
  const fields = {
    model: modelOf('openai', 'video'),
    prompt,
    seconds: String(nearestLength(seconds || USUAL_LENGTH)),
    size: shape === 'portrait' ? '720x1280' : '1280x720',
  };
  const picture = image ? { field: 'input_reference', place: image } : undefined;
  let film = await jsonOf<Film>(await postForm('/videos', key, fields, picture), WHO);
  await untilReady(
    async () => {
      film = await finishedFilm(film.id, key);
      return film.status === 'completed' ? film : null;
    },
    { who: WHO, every: LOOK_EVERY },
  );
  return { buf: await download(`${HOST}/videos/${film.id}/content`, signedBy(key)), ext: 'mp4' };
};
