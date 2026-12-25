import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { StandInContext, StandInMediaRecorder, StandInSocket, standInSound } from '@/testing/standInSound.ts';
import { listen } from './listen.ts';

const LOUD = [0.5, -0.5];
const QUIET = [0, 0];
let answers: Record<string, unknown>;

beforeEach(() => {
  vi.useFakeTimers();
  standInSound();
  answers = {
    'stt-token': { able: true, live: true, relaxed: false },
    transcribe: { text: 'from the clip' },
  };
  vi.stubGlobal('fetch', (address: string) => {
    const name = Object.keys(answers).find(known => address.includes(known));
    return Promise.resolve(Response.json(name ? answers[name] : { error: 'none' }));
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function begin(options: Parameters<typeof listen>[0] = {}) {
  const recorder = await listen(options);
  await vi.advanceTimersByTimeAsync(1);
  return { recorder, socket: StandInSocket.all[0], context: StandInContext.all[0] };
}

test('words arrive live and the certain ones are the answer', async () => {
  const heard: string[] = [];
  const { recorder, socket, context } = await begin({
    agentId: 'a b',
    onText: ({ text }) => heard.push(text),
  });
  expect(socket?.address).toContain('/brok/stt-live?agent=a%20b');
  context?.hear(LOUD);
  expect(socket?.sent).toHaveLength(0);
  socket?.open();
  expect(socket?.sent).toHaveLength(1);
  socket?.words('Hello');
  socket?.words('Hello there', { is_final: true });
  socket?.words('friend');
  void recorder.stop();
  socket?.words(' friend .', { is_final: true, from_finalize: true });
  await expect(recorder.done).resolves.toBe('Hello there friend.');
  expect(heard).toEqual(['Hello', 'Hello there', 'Hello there friend', 'Hello there friend.']);
  expect(socket?.sent.at(-1)).toBe('{"type":"Finalize"}');
  expect(context?.isClosed).toBe(true);
});

test('stops by itself after a silence, and gives up when nothing is said', async () => {
  const { recorder, socket, context } = await begin({ silenceMs: 500, emptyMs: 900 });
  socket?.open();
  context?.hear(LOUD);
  await vi.advanceTimersByTimeAsync(600);
  context?.hear(QUIET);
  socket?.words('Done', { is_final: true, from_finalize: true });
  await expect(recorder.done).resolves.toBe('Done');

  standInSound();
  const second = await begin({ emptyMs: 900 });
  await vi.advanceTimersByTimeAsync(1000);
  second.context?.hear(QUIET);
  await expect(second.recorder.done).resolves.toBeNull();
});

test('the recorded clip is written down when the live line fails', async () => {
  const { recorder, socket, context } = await begin();
  context?.hear(LOUD);
  socket?.close();
  void recorder.stop();
  await expect(recorder.done).resolves.toBe('from the clip');
});

test('a clip that cannot be written down says why, a very short one is just empty', async () => {
  answers.transcribe = { error: 'No service' };
  const first = await begin();
  first.context?.hear(LOUD);
  first.socket?.close();
  void first.recorder.stop();
  await expect(first.recorder.done).rejects.toThrow('No service');

  standInSound();
  StandInMediaRecorder.clipBytes = 10;
  const second = await begin();
  second.context?.hear(LOUD);
  second.socket?.close();
  void second.recorder.stop();
  await expect(second.recorder.done).resolves.toBe('');
});

test('a missing key is said at once and the microphone closes', async () => {
  answers['stt-token'] = { able: false };
  const { recorder, context } = await begin();
  await expect(recorder.done).rejects.toThrow('needs a Deepgram key');
  expect(context?.isClosed).toBe(true);
});

test('cancel answers nothing, and relaxed words lose their capitals but not names in capitals', async () => {
  answers['stt-token'] = { live: true, relaxed: true };
  const { recorder } = await begin();
  expect(recorder.look('Hello NASA and McDonald.')).toBe('hello NASA and McDonald');
  recorder.cancel();
  await expect(recorder.done).resolves.toBeNull();
});
