import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { HirePage } from './HirePage.tsx';

const ATTACK = '<img src=x onerror=alert(1)>';
const helper = (id: string, more = {}) => ({
  id,
  name: id,
  shape: 'star',
  color: 'violet',
  purpose: ATTACK,
  what: 'Keeps watch.',
  first: 'Look',
  mail: false,
  agentId: '',
  ...more,
});

let refusal: string;
let sent: { action: string; body: unknown }[];
let ideas: unknown;

function answerTo(action: string, body: unknown) {
  sent.push({ action, body });
  if (refusal && action !== 'helpers-lately') return { error: refusal };
  if (action === 'helpers-lately') return ideas;
  if (action === 'helpers-suggest')
    return { bots: [helper('Fern', { mail: true }), helper('Quill', { agentId: 'q' })], ask: '' };
  if (action === 'helpers-add') return { id: 'bot_1' };
  return { ok: true };
}

function show() {
  const props = {
    nameOf: (id: string) => (id === 'q' ? 'My Quill' : undefined),
    onTeamChanged: vi.fn(async () => {}),
    onSaid: vi.fn(),
    onOpenChat: vi.fn(),
    onSayHello: vi.fn(),
    onTalkItOver: vi.fn(),
    onMakeOne: vi.fn(),
    onSeeReady: vi.fn(),
    onNewRoom: vi.fn(),
  };
  render(<HirePage {...props} />);
  return props;
}

function ask(text: string) {
  fireEvent.change(screen.getByLabelText('What takes too much of your time'), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: 'Find a Bot' }));
}

const press = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }));
const asked = (action: string) => sent.filter(one => one.action === action).map(({ body }) => body);

beforeEach(() => {
  refusal = '';
  sent = [];
  ideas = { off: false, list: [helper('Watcher', { title: 'Someone for parcels', text: ATTACK })] };
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.stubGlobal('fetch', async (url: string, request: RequestInit) => {
    const answer = answerTo(url.split('/').pop() ?? '', JSON.parse(String(request.body)));
    return new Response(JSON.stringify(answer), {
      status: refusal && 'error' in (answer as object) ? 400 : 200,
    });
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('finds Bots, adds one and takes it back', async () => {
  const { onTeamChanged, onSayHello, onOpenChat } = show();
  ask('  parcels  ');
  expect(await screen.findByText(`Fern: ${ATTACK}`)).toBeTruthy();
  expect(document.querySelector('img')).toBeNull();
  expect(asked('helpers-suggest')).toEqual([{ text: 'parcels' }]);
  expect(screen.getByText('Keeps watch. Needs your email.')).toBeTruthy();
  await press('Open chat');
  expect(onOpenChat).toHaveBeenCalledWith('q');
  await press('Add Fern');
  await press('Say hello');
  expect(onSayHello).toHaveBeenCalledWith('bot_1');
  await press('Undo');
  expect(await screen.findByRole('button', { name: 'Add Fern' })).toBeTruthy();
  expect(asked('ready-undo')).toEqual([{ id: 'bot_1' }]);
  expect(onTeamChanged).toHaveBeenCalledTimes(2);
});

test('an empty question asks nothing, and a refusal is said', async () => {
  const { onSaid } = show();
  ask('   ');
  expect(asked('helpers-suggest')).toEqual([]);
  refusal = 'Not today';
  ask('parcels');
  await waitFor(() => expect(onSaid).toHaveBeenCalledWith('Not today'));
});

test('ideas are looked up once, can be refused and switched off', async () => {
  show();
  await press('Not for me');
  expect(await screen.findByText(/Nothing for now/)).toBeTruthy();
  expect(asked('helpers-no')).toEqual([{ id: 'Watcher' }]);
  await press('Stop suggesting');
  expect(await screen.findByText(/Suggestions are off/)).toBeTruthy();
  expect(asked('helpers-ideas')).toEqual([{ on: false }]);
  expect(asked('helpers-lately')).toHaveLength(1);
});
