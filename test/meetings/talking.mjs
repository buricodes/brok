import { createRequire } from 'node:module';

const RATE = 16_000;
const WebSocket = createRequire(new URL('../../backend/package.json', import.meta.url))('ws');

export const sound = (seconds, level = 100, channels = 1) => {
  const samples = new Int16Array(seconds * RATE * channels).fill(level);
  return Buffer.from(samples.buffer);
};

export function bothSides(seconds, mic, call) {
  const samples = new Int16Array(seconds * RATE * 2);
  for (let n = 0; n < samples.length; n += 2) samples.set([mic, call], n);
  return Buffer.from(samples.buffer);
}

export function openRecorder(brok, id, { channels = 1, headers = {} } = {}) {
  const url = `${brok.url.replace('http', 'ws')}/brok/meet-live?id=${id}&channels=${channels}`;
  const recorder = new WebSocket(url, { headers });
  return new Promise((resolve, reject) => {
    recorder.once('open', () => resolve(recorder));
    recorder.once('error', reject);
  });
}
