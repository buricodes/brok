import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { StandInContext, standInSound } from '@/testing/standInSound.ts';
import { playSpeech } from './playSpeech.ts';
import { prepareSpeech } from './speech.ts';

const SECOND = 48_000;
let voice: ReadableStreamDefaultController<Uint8Array>;
let isRefused = false;

beforeEach(() => {
  vi.useFakeTimers();
  standInSound([]);
  isRefused = false;
  vi.stubGlobal('fetch', () => {
    if (isRefused) return Promise.resolve(new Response('', { status: 500 }));
    return Promise.resolve(
      new Response(new ReadableStream({ start: controller => void (voice = controller) })),
    );
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function start() {
  const context = new StandInContext();
  const speech = prepareSpeech('Hello there');
  const playback = playSpeech(speech, { context: context as unknown as AudioContext });
  await vi.advanceTimersByTimeAsync(1);
  const say = async (bytes: number) => {
    voice.enqueue(new Uint8Array(bytes));
    await vi.advanceTimersByTimeAsync(1);
  };
  return { context, speech, playback, say };
}

test('waits for a little sound, then plays the pieces one after the other', async () => {
  const { context, playback, say } = await start();
  await say(1000);
  expect(context.started).toEqual([]);
  await say(SECOND - 1000);
  expect(context.started).toEqual([{ at: 0.05, seconds: 1 }]);
  await say(SECOND);
  expect(context.started[1]).toEqual({ at: 1.05, seconds: 1 });
  voice.close();
  await vi.advanceTimersByTimeAsync(3000);
  await expect(playback.ended).resolves.toBeUndefined();
});

test('collects more sound before going on after it ran dry', async () => {
  const { context, say } = await start();
  await say(SECOND);
  context.currentTime = 2;
  await say(SECOND / 10);
  expect(context.started).toHaveLength(1);
  await say(SECOND);
  expect(context.started).toHaveLength(2);
  expect(context.started[1]?.at).toBeCloseTo(2.05);
});

test('a sample cut in two pieces is put together again', async () => {
  const { speech, say } = await start();
  await say(3);
  expect(speech.bytes).toBe(2);
  await say(3);
  expect(speech.bytes).toBe(6);
});

test('a refused voice ends at once and says that it failed', async () => {
  isRefused = true;
  const { speech, playback } = await start();
  await expect(playback.ended).resolves.toBeUndefined();
  expect(speech.hasFailed).toBe(true);
});

test('a voice that dropped before its first sound is asked once more', async () => {
  const sound = () => new Response(new Uint8Array(SECOND));
  const ask = vi
    .fn()
    .mockRejectedValueOnce(new Error('dropped'))
    .mockImplementation(async () => sound());
  vi.stubGlobal('fetch', ask);
  const { speech, context } = await start();
  await vi.advanceTimersByTimeAsync(50);
  expect(ask).toHaveBeenCalledTimes(2);
  expect(speech.hasFailed).toBe(false);
  expect(context.started).toHaveLength(1);
});

test('a speaker that wakes up late is still heard to the end', async () => {
  const { context, playback, say } = await start();
  let isOver = false;
  void playback.ended.then(() => (isOver = true));
  await say(SECOND);
  voice.close();
  await vi.advanceTimersByTimeAsync(1000);
  context.currentTime = 0.5;
  await vi.advanceTimersByTimeAsync(500);
  expect(isOver).toBe(false);
  context.currentTime = 1.1;
  await vi.advanceTimersByTimeAsync(1000);
  expect(isOver).toBe(true);
});
