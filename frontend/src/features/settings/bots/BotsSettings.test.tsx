import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { BotSettings, Team } from '@shared/bots.ts';
import { testModels } from '@/testing/models.ts';
import { BotsSettings } from './BotsSettings.tsx';

const bot = (id: string, name: string, more: Partial<BotSettings> = {}): BotSettings => ({
  id,
  name,
  color: 'pink',
  shape: 'pebble',
  access: '',
  notify: 'all',
  again: 'once',
  films: 'auto',
  checks: 'auto',
  posting: null,
  logins: 'shared',
  reach: '',
  paused: false,
  cap: { day: 0, month: 0 },
  spent: { day: 1.234, month: 120 },
  blockedTools: [],
  ...more,
});

let team: Team;
let sites: { host: string }[];
let refusal: string;
let sent: { address: string; body: Record<string, unknown> }[];

function answerTo(address: string, body: Record<string, unknown>) {
  if (address === '/brok/bots') return team;
  if (address === '/brok/app/models') return testModels();
  if (address === '/brok/app/blocked-sites') return { sites };
  sent.push({ address, body });
  if (refusal) return { error: refusal };
  if (address === '/brok/app/site-allow') return { sites: sites.filter(({ host }) => host !== body.host) };
  if (address === '/brok/bots/set')
    team = { ...team, bots: team.bots.map(one => (one.id === body.id ? { ...one, ...body } : one)) };
  return { ok: true };
}

function show() {
  const props = { onGoTo: vi.fn(), onTeamChanged: vi.fn(), onSaid: vi.fn() };
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <BotsSettings known={{ bots: [], mainBot: 'brok' }} {...props} />
    </QueryClientProvider>,
  );
  return props;
}

const header = (name: string) => screen.findByRole('button', { name: new RegExp(`^${name}`) });
const isPressed = (group: string, choice: string) =>
  within(screen.getByRole('group', { name: group }))
    .getByRole('button', { name: choice })
    .getAttribute('aria-pressed') === 'true';

async function open(name: string) {
  const button = await header(name);
  if (button.getAttribute('aria-expanded') === 'false') fireEvent.click(button);
}

beforeEach(() => {
  team = { main: 'brok', pausedAll: false, bots: [bot('brok', 'Brok'), bot('nova', 'Nova')] };
  sites = [];
  refusal = '';
  sent = [];
  vi.stubGlobal('fetch', (address: string, options?: { body: string }) =>
    Promise.resolve(Response.json(answerTo(address, options ? JSON.parse(options.body) : {}))),
  );
});
afterEach(async () => {
  for (const button of screen.queryAllByRole('button', { expanded: true })) fireEvent.click(button);
  cleanup();
  vi.unstubAllGlobals();
});

test('says in one line how each Bot is set', async () => {
  team.bots[1] = bot('nova', 'Nova', { access: 'full', notify: 'mute', paused: true });
  show();
  await screen.findByText('Ask if risky. Tells you about everything.');
  screen.getByText('Paused. Never ask. Keeps everything in the inbox.');
});

test('when every Bot is paused, Brok still is not', async () => {
  team.pausedAll = true;
  show();
  await screen.findByText('Paused. Ask if risky. Tells you about everything.');
  screen.getByText('Ask if risky. Tells you about everything.');
});

test('Brok has no limits, logins or pause of its own', async () => {
  show();
  await open('Brok');
  await screen.findByText('Before it acts');
  expect(screen.queryByText('Spending limit')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull();
});

test('a choice shows at once and names the right Bot', async () => {
  show();
  await open('Nova');
  fireEvent.click(await screen.findByRole('button', { name: 'Never ask' }));
  await waitFor(() => expect(isPressed('What Nova does before it acts', 'Never ask')).toBe(true));
  expect(sent).toEqual([{ address: '/brok/bots/set', body: { id: 'nova', access: 'full' } }]);
});

test('a refused choice goes back and says why', async () => {
  refusal = 'Not today';
  const { onSaid } = show();
  await open('Nova');
  fireEvent.click(await screen.findByRole('button', { name: 'Never ask' }));
  await waitFor(() => expect(onSaid).toHaveBeenCalledWith('Not today'));
  await waitFor(() => expect(isPressed('What Nova does before it acts', 'Ask if risky')).toBe(true));
});

test('a limit is sent for the right time and shows what was kept', async () => {
  const { onSaid } = show();
  await open('Nova');
  screen.getByText('Used today $1.23, this month $120.00');
  const field = screen.getByLabelText<HTMLInputElement>('Limit a month');
  fireEvent.change(field, { target: { value: '30 dollars' } });
  team = { ...team, bots: [bot('brok', 'Brok'), bot('nova', 'Nova', { cap: { day: 0, month: 30 } })] };
  fireEvent.blur(field);
  await waitFor(() => expect(field.value).toBe('30'));
  expect(sent).toEqual([{ address: '/brok/bots/set', body: { id: 'nova', capMonth: '30 dollars' } }]);
  expect(onSaid).toHaveBeenCalledWith('Limit saved');
});

test('typed rules stay in the field when they could not be saved', async () => {
  refusal = 'Not today';
  const { onSaid } = show();
  await open('Nova');
  const rules = screen.getByLabelText<HTMLTextAreaElement>('When Nova messages you first');
  fireEvent.change(rules, { target: { value: 'Only good news' } });
  fireEvent.blur(rules);
  await waitFor(() => expect(onSaid).toHaveBeenCalledWith('Not today'));
  expect(rules.value).toBe('Only good news');
  expect(onSaid).not.toHaveBeenCalledWith('Saved');
});

test('posting on X is only there for Bots that were asked about it', async () => {
  team.bots[1] = bot('nova', 'Nova', { posting: 'on' });
  const { onTeamChanged } = show();
  await open('Nova');
  const posting = await screen.findByRole('group', { name: 'Posting on X for Nova' });
  fireEvent.click(within(posting).getByRole('button', { name: 'Off' }));
  await waitFor(() => expect(onTeamChanged).toHaveBeenCalled());
  expect(sent).toEqual([{ address: '/brok/app/x-on', body: { agentId: 'nova', on: false } }]);
  await open('Brok');
  await waitFor(() => expect(screen.queryByText('Posts and messages on X')).toBeNull());
});

test('pausing one Bot and pausing every Bot are different requests', async () => {
  const { onTeamChanged } = show();
  await open('Nova');
  fireEvent.click(await screen.findByRole('button', { name: 'Pause' }));
  fireEvent.click(screen.getByRole('button', { name: 'Pause every Bot' }));
  await waitFor(() => expect(onTeamChanged).toHaveBeenCalled());
  expect(sent).toEqual([
    { address: '/brok/bots/set', body: { id: 'nova', paused: true } },
    { address: '/brok/bots/pause-all', body: { paused: true } },
  ]);
});

test('an allowed site leaves the list', async () => {
  sites = [{ host: 'bad.example' }, { host: 'other.example' }];
  show();
  fireEvent.click(await screen.findByRole('button', { name: 'Allow bad.example again' }));
  await waitFor(() => expect(screen.queryByText('bad.example')).toBeNull());
  screen.getByText('other.example');
});

test('the model is changed on its own page', async () => {
  const { onGoTo } = show();
  await open('Nova');
  await screen.findByText('Opus 5.6 on your plan');
  fireEvent.click(screen.getByRole('button', { name: 'Change' }));
  expect(onGoTo).toHaveBeenCalledWith('models');
});

test('each save says so in the order it was made', async () => {
  const { onSaid } = show();
  await open('Nova');
  const rules = screen.getByLabelText('When Nova messages you first');
  fireEvent.change(rules, { target: { value: 'Only good news' } });
  fireEvent.blur(rules);
  const limit = screen.getByLabelText('Limit a day');
  fireEvent.change(limit, { target: { value: '4' } });
  fireEvent.blur(limit);
  await waitFor(() => expect(onSaid).toHaveBeenCalledTimes(2));
  expect(onSaid.mock.calls).toEqual([['Saved'], ['Limit saved']]);
});
