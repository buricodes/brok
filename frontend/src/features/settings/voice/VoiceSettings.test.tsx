import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { AudioDevice } from '@/lib/sound/devices.ts';
import type { Recorder } from '@/lib/sound/listen.ts';
import { LINE } from './check/line.ts';
import { VoiceSettings } from './VoiceSettings.tsx';

const sound = vi.hoisted(() => ({ currentDevices: vi.fn(), listen: vi.fn() }));
vi.mock('@/lib/sound/devices.ts', () => ({ currentDevices: sound.currentDevices }));
vi.mock('@/lib/sound/listen.ts', () => ({ listen: sound.listen }));
vi.mock('@/lib/sound/speech.ts', () => ({ prepareSpeech: () => ({ parts: [1] }), warmVoice: vi.fn() }));
vi.mock('@/lib/sound/playSpeech.ts', () => ({
  playSpeech: () => ({ ended: Promise.resolve(), stop: vi.fn() }),
}));

const device = (name: string): AudioDevice => ({ id: name, base: name, name, hint: '', group: '' });
const mac = device('Mac microphone');
const yeti = device('Yeti');
const speakers = device('Mac speakers');
const audio = { mic: null, speaker: null, follow: true, quiet: true, writes: true, talks: true, mac: true };

let answers: Record<string, object>;
let sent: { address: string; body: unknown }[];
let mics: AudioDevice[];
let sayLine: (words: string | null) => void;
let onText: ((heard: { text: string }) => void) | undefined;
let recorder: Recorder;
let loudness: number;
let measured: number;
let stopTrack: ReturnType<typeof vi.fn<() => void>>;

class StubAudioContext {
  destination = {};
  createAnalyser = () => ({
    fftSize: 8,
    connect: () => {},
    getFloatTimeDomainData: (samples: Float32Array) => {
      measured++;
      samples.fill(loudness);
    },
  });
  createMediaStreamSource = () => ({ connect: () => {} });
  close = () => Promise.resolve();
}

function stubWindow() {
  const stream = { getTracks: () => [{ stop: stopTrack }] };
  const mediaDevices = Object.assign(new EventTarget(), { getUserMedia: () => Promise.resolve(stream) });
  vi.stubGlobal('navigator', { mediaDevices, clipboard: { writeText: vi.fn() }, userAgent: 'test' });
  vi.stubGlobal('AudioContext', StubAudioContext);
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.stubGlobal('requestAnimationFrame', () => 0);
  Element.prototype.scrollIntoView = () => {};
  sound.currentDevices.mockImplementation(async () => ({
    mic: mics[0] ?? null,
    speaker: speakers,
    now: { mic: { real: mics, usual: mics[0] ?? null }, speaker: { real: [speakers], usual: speakers } },
    saved: audio,
  }));
  sound.listen.mockImplementation(async options => {
    ({ onText } = options);
    return recorder;
  });
  vi.stubGlobal('fetch', (address: string, options?: { body: string }) => {
    if (options && options.body !== '{}') sent.push({ address, body: JSON.parse(options.body) });
    return Promise.resolve(Response.json(answers[address]));
  });
}

function show() {
  const props = { face: { shape: 'pebble', color: 'pink' }, onGoTo: vi.fn(), onProblem: vi.fn() };
  const { unmount } = render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <VoiceSettings {...props} />
    </QueryClientProvider>,
  );
  return { ...props, unmount };
}
const button = (name: string | RegExp) => screen.findByRole('button', { name });
async function pressFirst(name: string) {
  const [first] = await screen.findAllByRole('button', { name });
  if (first) fireEvent.click(first);
}
const title = (name: string) => screen.findByRole('heading', { name });
async function startTest() {
  await button(/^Mac microphone/);
  fireEvent.click(await button('Start the test'));
  await screen.findByText('Read this out loud');
  await waitFor(() => expect(measured).toBeGreaterThan(mics.length));
}

beforeEach(() => {
  sent = [];
  mics = [mac, yeti];
  loudness = 0.5;
  stopTrack = vi.fn();
  onText = undefined;
  measured = 0;
  const done = new Promise<string | null>(resolve => (sayLine = resolve));
  recorder = {
    done,
    stop: vi.fn(),
    cancel: vi.fn(() => sayLine(null)),
    loudest: () => loudness,
    name: '',
    seconds: () => 0,
    look: words => words,
  };
  answers = {
    '/brok/app/audio-devices': {
      devices: [
        { name: 'Mac microphone', kind: 'builtin', mic: { level: 60 } },
        { name: 'Mac speakers', kind: 'builtin', speaker: { level: 40 } },
      ],
    },
    '/brok/app/audio-set': audio,
    '/brok/app/audio-level': { ok: true },
    '/brok/app/audio-service': { service: 'ok' },
    '/brok/status': { voice: { deepgram: true, voiceId: null } },
    '/brok/voice-check': {
      voices: Array.from({ length: 6 }, (_, index) => ({
        id: index ? `aura-${index}` : 'flux-cole-en',
        name: `Voice ${index} (British)`,
        accent: 'British',
      })),
    },
    '/brok/app/prefs': {
      polish: true,
      sounds: false,
      styles: { messages: 'very casual', email: 'formal' },
    },
    '/brok/config': { ok: true },
    '/brok/permissions/open': { ok: true },
    '/brok/permissions': { microphone: 'granted' },
  };
  stubWindow();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('the test hears the line, answers, and says that all is well', async () => {
  show();
  await startTest();
  onText?.({ text: LINE.join(' ') });
  sayLine(LINE.join(' '));
  await title('You two are good to go');
  screen.getByText('Brok heard every word, and answered through Mac speakers.');
  fireEvent.click(await button('Done'));
  await title('Can you two hear each other?');
});

test('silence is told apart from words nobody understands', async () => {
  loudness = 0;
  show();
  await startTest();
  sayLine('');
  await title('Mac microphone is silent');
});

test('without words it asks whether the speech service is the reason', async () => {
  answers['/brok/app/audio-service'] = { service: 'refused' };
  const { onGoTo } = show();
  await startTest();
  sayLine('');
  await title('Deepgram did not accept your key');
  fireEvent.click(await button('Change the key'));
  expect(onGoTo).toHaveBeenCalledWith('keys');
});

test('a microphone that is turned down can be turned up from the result', async () => {
  loudness = 0.05;
  answers['/brok/app/audio-devices'] = {
    devices: [{ name: 'Mac microphone', kind: 'builtin', mic: { level: 12 } }],
  };
  show();
  await startTest();
  sayLine('hello');
  await title('Your microphone is turned down to 12%');
  fireEvent.click(await button('Turn it up'));
  await screen.findByText('Read this out loud');
  expect(sent).toContainEqual({
    address: '/brok/app/audio-level',
    body: { side: 'mic', name: 'Mac microphone', level: 75 },
  });
});

test('unplugging the microphone during the test ends it and says so', async () => {
  show();
  await startTest();
  mics = [yeti];
  navigator.mediaDevices.dispatchEvent(new Event('devicechange'));
  await title('Mac microphone was unplugged');
  screen.getByText('Brok listens to Yeti now.');
  expect(recorder.cancel).toHaveBeenCalled();
});

test('carries on by itself once the Mac allows the microphone', async () => {
  sound.listen.mockRejectedValueOnce(Object.assign(new Error('no'), { code: 'blocked' }));
  show();
  await button(/^Mac microphone/);
  fireEvent.click(await button('Start the test'));
  await title('Your Mac is not letting Brok listen');
  fireEvent.click(await button('Open System Settings'));
  await screen.findByText('Read this out loud', {}, { timeout: 3000 });
});

test('leaving the page lets go of every microphone', async () => {
  const { unmount } = show();
  await startTest();
  unmount();
  expect(recorder.cancel).toHaveBeenCalled();
  await waitFor(() => expect(stopTrack).toHaveBeenCalledTimes(2));
});

test('choosing a microphone keeps the choice, and the computer own choice at that moment', async () => {
  show();
  fireEvent.click(await button(/^Yeti/));
  await waitFor(() =>
    expect(sent).toEqual([
      { address: '/brok/app/audio-set', body: { mic: { name: 'Yeti', usual: 'Mac microphone' } } },
    ]),
  );
});

test('four voices at first with the one in use on top, and another can be chosen', async () => {
  answers['/brok/status'] = { voice: { deepgram: true, voiceId: 'aura-5' } };
  show();
  await button('Hear Voice 5');
  expect(screen.getAllByRole('button', { name: /^Hear/ })).toHaveLength(4);
  expect(screen.getByRole<HTMLInputElement>('slider', { name: 'Speed' }).disabled).toBe(true);
  fireEvent.click(await button('Show all 6 voices'));
  expect(screen.getAllByRole('button', { name: /^Hear/ })).toHaveLength(6);
  await pressFirst('Use');
  await waitFor(() =>
    expect(screen.getByRole<HTMLInputElement>('slider', { name: 'Speed' }).disabled).toBe(false),
  );
  expect(sent).toEqual([{ address: '/brok/config', body: { deepgramVoice: 'flux-cole-en' } }]);
});

test('without a key it says how to give Brok a voice', async () => {
  answers['/brok/status'] = { voice: { deepgram: false, voiceId: null } };
  const { onGoTo } = show();
  await screen.findByText('Brok has no voice yet');
  fireEvent.click(await button('Add a key'));
  expect(onGoTo).toHaveBeenCalledWith('keys');
});

test('the writing style is for messages and everything but email', async () => {
  show();
  await screen.findByText('Dictation');
  await pressFirst('Casual');
  await waitFor(() =>
    expect(sent).toEqual([
      { address: '/brok/app/prefs', body: { styles: { messages: 'casual', other: 'casual' } } },
    ]),
  );
});
