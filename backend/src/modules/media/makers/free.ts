import { checked, endingOf } from '../answers.ts';
import type { Maker, Order, Shape } from '../types.ts';

const LONGEST_PROMPT = 900;
const LEAST_SIDE = 256;
const MOST_SIDE = 1536;
const USUAL_SIDE = 1024;
const SEEDS = 1e9;

const sideOf = (asked?: number) => Math.min(MOST_SIDE, Math.max(LEAST_SIDE, Math.round(asked || USUAL_SIDE)));

function sizeOf({ width, height }: Order, shape: Shape | null) {
  if (shape === 'landscape') return { width: 1536, height: 864 };
  if (shape === 'portrait') return { width: 864, height: 1536 };
  return { width: sideOf(width), height: sideOf(height) };
}

export const freeImage: Maker = async (order, shape) => {
  const { width, height } = sizeOf(order, shape);
  const prompt = encodeURIComponent(order.prompt.slice(0, LONGEST_PROMPT));
  const seed = Math.floor(Math.random() * SEEDS);
  const address = `https://image.pollinations.ai/prompt/${prompt}?width=${width}&height=${height}&nologo=true&private=true&model=flux&seed=${seed}`;
  const response = await checked(
    await fetch(address, { headers: { accept: 'image/*' } }),
    'Free image service',
  );
  const mime = response.headers.get('content-type') || '';
  return { buf: Buffer.from(await response.arrayBuffer()), ext: endingOf(mime, 'jpg') };
};
