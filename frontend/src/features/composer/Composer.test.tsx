import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Providers } from '@/app/Providers.tsx';
import { standInNews } from '@/testing/news.tsx';
import { Composer } from './Composer.tsx';
import { ThingShelf } from './things/ThingShelf.ts';
import type { ComposerHandle, ComposerNews, ComposerTools } from './composer.ts';

const { listen } = vi.hoisted(() => ({ listen: vi.fn() }));
vi.mock('@/lib/sound/listen.ts', () => ({ listen }));

const { Follow, put } = standInNews<ComposerNews>();

const mate = (id: string, name: string) => ({ id, name, color: '', shape: '' });
const BROK = mate('brok', 'Brok');
const TEAM = [BROK, { ...mate('quill', 'Quill'), purpose: 'Writes for you' }];
const asked = vi.fn();
let answers: Record<string, unknown>;
let handle: ComposerHandle;
let openedBot: string;
let hear: (words: string | null) => void;
let tools: ComposerTools;

const newsOf = (change: Partial<ComposerNews> = {}): ComposerNews => ({
  bot: BROK,
  team: TEAM,
  mainBot: 'brok',
  isLive: false,
  model: 'Sonnet',
  films: '',
  ...change,
});

const makeTools = (): ComposerTools => ({
  onReady: ready => (handle = ready),
  onLeave: vi.fn(),
  shelf: new ThingShelf(),
  onNote: vi.fn(),
  onAdd: vi.fn(),
  onModel: vi.fn(),
  onFilmHow: vi.fn(),
  closeMenu: vi.fn(),
  saveDraft: vi.fn(),
  onDraft: vi.fn(),
  keepDraftFor: vi.fn(),
  openedBot: () => openedBot,
  isChatOpen: () => true,
  isWorking: () => true,
  takeBotFile: () => false,
  pathOf: () => '',
});

beforeEach(() => {
  asked.mockClear();
  answers = { send: { ok: true }, 'dictate-language': {}, 'dictate-polish': { text: 'Tidy words.' } };
  openedBot = 'brok';
  tools = makeTools();
  listen.mockImplementation(async () => ({
    done: new Promise<string | null>(resolve => (hear = resolve)),
    stop: () => hear('spoken words'),
    cancel: vi.fn(),
    loudest: () => 0,
  }));
  vi.stubGlobal('fetch', async (address: string, { body }: RequestInit) => {
    const name = address.split('/').at(-1) ?? '';
    asked(name, JSON.parse(String(body)));
    return Response.json(await answers[name]);
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function open(change?: Partial<ComposerNews>) {
  put(newsOf(change));
  return render(
    <Providers>
      <Follow>{news => <Composer news={news} tools={tools} />}</Follow>
    </Providers>,
  );
}
const field = () => screen.getByPlaceholderText<HTMLTextAreaElement>(/^Message/);
const type = (words: string) => fireEvent.input(field(), { target: { value: words } });
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
function holdSending() {
  let answer: (body: unknown) => void = () => {};
  answers.send = new Promise(resolve => (answer = resolve));
  return (body: unknown) => answer(body);
}
const sent = () => asked.mock.calls.filter(([name]) => name === 'send').map(([, body]) => body);

test('Enter sends the words once and empties the box', async () => {
  open();
  type('  Hello  ');
  fireEvent.keyDown(field(), { key: 'Enter' });
  await waitFor(() => expect(sent()).toEqual([{ agentId: 'brok', text: 'Hello', attachments: [] }]));
  expect(field().value).toBe('');
});

test('Shift and Enter, or an empty box, send nothing', () => {
  open();
  fireEvent.keyDown(field(), { key: 'Enter' });
  type('One');
  fireEvent.keyDown(field(), { key: 'Enter', shiftKey: true });
  expect(asked).not.toHaveBeenCalled();
});

test('news about the chat leaves the words being typed alone', async () => {
  open();
  const box = field();
  type('Half a sen');
  act(() => put(newsOf({ isLive: true, bot: mate('nova', 'Nova') })));
  await screen.findByPlaceholderText('Message Nova');
  expect(field()).toBe(box);
  expect(box.value).toBe('Half a sen');
});

test('a message that could not be sent comes back before what was typed since', async () => {
  const refuse = holdSending();
  open();
  act(() => void handle.addQuote('Nova', 'her words'));
  type('First');
  press('Send');
  type('Second');
  refuse({ error: 'Brok is away' });
  await waitFor(() => expect(field().value).toBe('First\nSecond'));
  expect(screen.getByText('her words')).toBeTruthy();
  expect(tools.onNote).toHaveBeenCalledWith('Brok is away');
});

test('a message that failed after switching chats is kept for its own chat', async () => {
  const refuse = holdSending();
  open();
  type('For Brok');
  press('Send');
  openedBot = 'nova';
  type('For Nova');
  refuse({ error: 'Brok is away' });
  await waitFor(() => expect(tools.keepDraftFor).toHaveBeenCalledWith('brok', 'For Brok'));
  expect(field().value).toBe('For Nova');
});

test('the button stops the Bot only when there is nothing to send', async () => {
  answers.interrupt = { ok: true };
  open({ isLive: true });
  fireEvent.click(screen.getByTitle('Stop'));
  await waitFor(() => expect(asked).toHaveBeenCalledWith('interrupt', { agentId: 'brok' }));
  type('x');
  expect(screen.queryByTitle('Stop')).toBeNull();
});

test('words from outside never become code', () => {
  const attack = '<img src=x onerror=alert(1)>';
  const { container } = open();
  act(() => {
    handle.addQuote(attack, attack);
    tools.shelf.put('brok', [
      { id: 1, spot: { app: attack, label: attack, icon: 'javascript:alert(1)' } },
      { id: 2, name: `${attack}.pdf`, path: '/tmp/a.pdf' },
      { id: 3, name: 'a.png', path: 'data:text/html,<script>alert(1)</script>' },
    ]);
  });
  expect(container.querySelector('[onerror], script')).toBeNull();
  const addresses = [...container.querySelectorAll('img')].map(image => image.getAttribute('src') ?? '');
  expect(addresses.filter(address => /^(javascript|data:text)/.test(address))).toEqual([]);
});

test('dictated words are tidied and stay in the box', async () => {
  open();
  type('Dear Nova');
  field().setSelectionRange(9, 9);
  field().focus();
  press('Speak');
  await screen.findByText('Listening');
  await act(async () => {});
  press('Stop and keep the text');
  await waitFor(() => expect(field().value).toBe('Dear Nova Tidy words.'));
});

test('Escape while dictating puts back what was there', async () => {
  open();
  type('Dear Nova');
  press('Speak');
  await screen.findByText('Listening');
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(field().value).toBe('Dear Nova');
  expect(field().readOnly).toBe(false);
});

test('leaving hands over the words, also in the middle of dictation', async () => {
  const { unmount } = open();
  type('Keep me');
  press('Speak');
  await screen.findByText('Listening');
  unmount();
  expect(tools.onLeave).toHaveBeenCalledWith('Keep me');
});
