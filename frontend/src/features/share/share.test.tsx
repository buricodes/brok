import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { FriendBotPage, ReadyPage, SharePage } from './index.ts';

const ATTACK = '<img src=x onerror=alert(1)>';
const FILE = {
  name: 'Pal',
  purpose: ATTACK,
  instructions: ATTACK,
  shape: 'heart',
  color: 'orange',
  skills: [{ name: 'one', description: ATTACK, content: ATTACK }],
  routines: [{ name: 'Morning', prompt: ATTACK }],
};
const BOT = { id: 'nova', name: 'Nova', shape: 'star', color: 'violet', purpose: 'News' };
const found = (id: string, kind: string, hit: string) => ({
  id,
  kind,
  hit,
  where: 'its instructions',
  more: 0,
  before: 'by ',
  after: '',
});
const READY = {
  id: 'prep',
  name: 'Prep',
  shape: 'star',
  color: 'gray',
  kind: 'work',
  purpose: 'Meetings',
  what: ATTACK,
  first: 'Look',
  apps: [{ icon: 'mail', name: 'Your email' }],
  routines: 1,
  have: '',
};

let refusal: string;
let sent: { action: string; body: unknown }[];

function answerTo(action: string, body: unknown) {
  sent.push({ action, body });
  if (refusal) return { error: refusal };
  if (action === 'ready') return { list: [READY] };
  if (action === 'bot-share')
    return {
      skills: ['one'],
      routines: [],
      extras: 0,
      checked: true,
      found: [found('f0', 'person', 'Sam'), found('f1', 'key', 'abc…')],
    };
  if (action === 'bot-file') return { file: FILE };
  if (action === 'bot-save') return { path: '/x/Nova.brokbot', name: 'Nova.brokbot' };
  return { id: 'bot_1', ok: true };
}

const listeners = () => ({
  onTeamChanged: vi.fn(async () => {}),
  onSayHello: vi.fn(async () => {}),
  onSaid: vi.fn(),
});
const press = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }));
const asked = (action: string) => sent.filter(one => one.action === action).map(({ body }) => body);

beforeEach(() => {
  refusal = '';
  sent = [];
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.stubGlobal('fetch', async (url: string, request: RequestInit) => {
    const answer = answerTo(url.split('/').pop() ?? '', JSON.parse(String(request.body)));
    return new Response(JSON.stringify(answer), { status: refusal ? 400 : 200 });
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('a shared Bot leaves private things out unless they are kept', async () => {
  render(<SharePage bot={BOT} onSaid={vi.fn()} onTop={vi.fn()} />);
  expect(await screen.findByText('Always taken out')).toBeTruthy();
  expect(screen.getAllByRole('button', { name: /^Keep/ })).toHaveLength(1);
  expect(screen.getByText(/Two private things are taken out/)).toBeTruthy();
  await press('Keep Sam');
  expect(screen.getByText(/One private thing is taken out/)).toBeTruthy();
  fireEvent.click(screen.getByRole('switch', { name: 'Send its skills along' }));
  await press('Save the file');
  expect(await screen.findByText('Nova.brokbot is in your Downloads')).toBeTruthy();
  expect(asked('bot-save')).toEqual([
    { id: 'nova', skills: false, routines: true, keep: ['f0'], shape: 'star', color: 'violet' },
  ]);
  await press(/^Show/);
  expect(asked('reveal')).toEqual([{ path: '/x/Nova.brokbot' }]);
});

test('every word of the file is shown as plain words', async () => {
  render(<SharePage bot={BOT} onSaid={vi.fn()} onTop={vi.fn()} />);
  await screen.findByText('Always taken out');
  await press('Read the whole file first');
  expect((await screen.findAllByText(ATTACK)).length).toBe(5);
  expect(document.querySelector('img')).toBeNull();
});

test('a Bot from a friend warns about tricks and is only added when asked', async () => {
  const listen = listeners();
  const onLeave = vi.fn();
  const opened = {
    key: 'k',
    as: 'Pal 2',
    bot: { ...FILE, odd: [{ where: 'its instructions', hit: ATTACK }] },
  };
  render(<FriendBotPage opened={opened} onLeave={onLeave} {...listen} />);
  expect(screen.getByRole('alert').textContent).toContain(ATTACK);
  expect(document.querySelector('img')).toBeNull();
  await press('Not now');
  expect(onLeave).toHaveBeenCalled();
  expect(sent).toEqual([]);
  await press('Add Pal 2 to my team');
  await waitFor(() => expect(listen.onSayHello).toHaveBeenCalledWith('bot_1'));
  expect(asked('bot-add')).toEqual([{ key: 'k' }]);
});

test('a ready made Bot is added and taken back', async () => {
  const listen = listeners();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ReadyPage nameOf={() => undefined} onPickFile={vi.fn()} {...listen} />
    </QueryClientProvider>,
  );
  await press('Add Prep');
  await press('Undo');
  expect(await screen.findByRole('button', { name: 'Add Prep' })).toBeTruthy();
  expect(asked('ready-undo')).toEqual([{ id: 'bot_1' }]);
  refusal = 'Not today';
  await press('Add Prep');
  await waitFor(() => expect(listen.onSaid).toHaveBeenCalledWith('Not today'));
});
