import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { BrainPage } from './index.ts';
import { Sky } from './sky/Sky.ts';

const sound = vi.hoisted(() => ({ listen: vi.fn(), readAloud: vi.fn() }));
vi.mock('@/lib/sound/listen.ts', () => ({ listen: sound.listen }));
vi.mock('@/lib/sound/playSpeech.ts', () => ({ readAloud: sound.readAloud }));
vi.mock('@/lib/sound/speech.ts', () => ({ warmVoice: vi.fn() }));

const HOSTILE = '<img src=x onerror="window.broken=1">';
const map = {
  nodes: [
    { id: 'brok', type: 'bot', name: 'Brok', main: true, purpose: 'Runs the team' },
    { id: 'nova', type: 'bot', name: 'Nova', purpose: 'Finds the news' },
    { id: 'mem1', type: 'memory', name: 'Memory', detail: HOSTILE },
  ],
  links: [
    { source: 'brok', target: 'nova', kind: 'team' },
    { source: 'brok', target: 'mem1', kind: 'leaf' },
  ],
};
let sent: { address: string; body: Record<string, unknown> }[];
let answers: Record<string, unknown>;
let hear: (words: string | null) => void;
let cancelled: number;
let onText: (heard: { text: string }) => void;

function answer(address: string, options?: RequestInit) {
  if (options?.method === 'POST') sent.push({ address, body: JSON.parse(String(options.body)) });
  if (address.startsWith('/brok/brain/live'))
    return Response.json({ now: 1, running: ['nova'], ver: '1', events: [], steps: [] });
  return Response.json(answers[address] ?? {});
}

beforeEach(() => {
  sent = [];
  cancelled = 0;
  answers = {
    '/brok/brain': map,
    '/brok/memory': { ok: true },
    '/brok/brain/ask': { answer: HOSTILE, ids: ['mem1'] },
  };
  vi.stubGlobal('fetch', (address: string, options?: RequestInit) =>
    Promise.resolve(answer(address, options)),
  );
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal('requestAnimationFrame', () => 0);
  HTMLCanvasElement.prototype.getContext = () => null;
  Element.prototype.setPointerCapture = () => {};
  sound.readAloud.mockReturnValue({ ended: Promise.resolve(), stop: vi.fn() });
  sound.listen.mockImplementation(async options => {
    ({ onText } = options);
    const done = new Promise<string | null>(resolve => (hear = resolve));
    return { done, stop: () => hear('water the plants'), cancel: () => cancelled++, loudest: () => 0 };
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function open() {
  const page = render(<BrainPage />);
  await screen.findByText('Nova');
  return page;
}

function pressStar(id: string, button = 0) {
  vi.spyOn(Sky.prototype, 'starAt').mockImplementation(function (this: Sky) {
    return this.graph.find(id) ?? null;
  });
  const canvas = document.querySelector('canvas') as HTMLCanvasElement;
  if (button) return fireEvent.contextMenu(canvas);
  fireEvent.pointerDown(canvas, { button: 0 });
  fireEvent.pointerUp(canvas);
}

test('shows the Bots, what they know and who is working', async () => {
  await open();
  expect(screen.getByText('2 Bots')).toBeTruthy();
  expect(screen.getByText('1 memories')).toBeTruthy();
  expect(await screen.findByText(/working/)).toBeTruthy();
});

test('sends what was said to the Bot that was pressed', async () => {
  await open();
  pressStar('nova');
  await screen.findByText('Talk to Nova');
  await act(async () => onText({ text: 'water the' }));
  expect(screen.getByText('water the')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  await screen.findByText(/Nova is on it/);
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({
    address: '/rpc/BotService/SendUserMessage',
    body: { agentId: 'nova', text: 'water the plants' },
  });
});

test('closing the microphone sends nothing', async () => {
  const page = await open();
  pressStar('nova');
  fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
  await act(async () => hear('too late'));
  pressStar('nova');
  await screen.findByRole('button', { name: 'Cancel' });
  page.unmount();
  expect(cancelled).toBe(2);
  expect(sent).toHaveLength(0);
});

test('forgets a memory only after a second press', async () => {
  await open();
  pressStar('mem1', 2);
  fireEvent.click(await screen.findByRole('button', { name: 'Forget this' }));
  expect(sent).toHaveLength(0);
  fireEvent.click(screen.getByRole('button', { name: 'Click again to be sure' }));
  await waitFor(() => expect(screen.queryByText(HOSTILE)).toBeNull());
  expect(sent).toEqual([{ address: '/brok/memory', body: { id: 'mem1', forget: true } }]);
});

test('says so when a memory could not be forgotten', async () => {
  answers['/brok/memory'] = { ok: false };
  await open();
  pressStar('mem1', 2);
  fireEvent.click(await screen.findByRole('button', { name: 'Forget this' }));
  fireEvent.click(screen.getByRole('button', { name: 'Click again to be sure' }));
  expect(await screen.findByRole('button', { name: 'That did not work. Try again' })).toBeTruthy();
});

test('answers a question in plain words and Escape clears it', async () => {
  const page = await open();
  const field = screen.getByPlaceholderText('Ask the brain anything…');
  fireEvent.change(field, { target: { value: ' what do I like ' } });
  fireEvent.keyDown(field, { key: 'Enter' });
  await screen.findByText(HOSTILE);
  expect(sent).toEqual([{ address: '/brok/brain/ask', body: { q: 'what do I like' } }]);
  expect(page.container.querySelector('img')).toBeNull();
  fireEvent.keyDown(page.container.firstElementChild as Element, { key: 'Escape' });
  expect(screen.queryByText(HOSTILE)).toBeNull();
});
