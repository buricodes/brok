import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { testModels } from '@/testing/models.ts';
import { UsageSettings } from './UsageSettings.tsx';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const nova = { id: 'nova', name: 'Nova', color: 'violet', shape: 'cloud' };
const sage = { id: 'sage', name: 'Sage', color: 'green', shape: 'egg' };
const daily = {
  id: 'r1',
  bot: 'nova',
  name: 'Digest',
  kind: 'daily',
  status: 'ask',
  quiet: 9,
  of: 10,
  less: 4,
};
const savingsWith = (...tips: object[]) => ({ parts: [{ kind: 'chats', share: 1 }], tips });
let answers: Record<string, object>;
let sent: { address: string; body: unknown }[];

function makeAnswers(): Record<string, object> {
  const start = Date.now() - DAY;
  const work = { day: Date.UTC(2026, 11, 24), bots: { nova: 3, sage: 1 }, botRuns: { nova: 2 } };
  return {
    '/brok/app/usage-week': {
      weekly: { percent: 40, resetAt: start + 7 * DAY },
      session: null,
      start,
      stepMs: 2 * HOUR,
      bots: { nova: [3], sage: [1] },
    },
    '/brok/usage-data?days=90': {
      days: [{ ...work, sources: { user: 4 } }],
      bots: [nova, sage],
      main: 'nova',
    },
    '/brok/app/usage-paid': { paid: [{ id: 'plan', usd: 4, bots: ['nova', 'gone'] }], spike: true },
    '/brok/app/savings': savingsWith(daily),
    '/brok/app/keys': { keys: [] },
    '/brok/app/models': testModels(),
    '/brok/bots': { caps: { day: 0, month: 9, spent: { day: 1, month: 2 } } },
    '/brok/bots/caps': { ok: true },
    '/brok/app/spike': { ok: true },
  };
}

function show() {
  const props = { onGoTo: vi.fn(), onSaid: vi.fn() };
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <UsageSettings {...props} />
    </QueryClientProvider>,
  );
  return props;
}
const button = (name: string | RegExp) => screen.findByRole('button', { name });

beforeEach(() => {
  sent = [];
  answers = makeAnswers();
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.stubGlobal('fetch', (address: string, options?: { body: string }) => {
    if (options && options.body !== '{}') sent.push({ address, body: JSON.parse(options.body) });
    return Promise.resolve(Response.json(answers[address]));
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('thinking a Bot away from the plan lowers the figure, and leads to Models', async () => {
  const props = show();
  await screen.findByText('of this week is used.');
  fireEvent.click(await button('Nova'));
  await screen.findByText('is all you would have used.');
  await screen.findByRole('img', { name: /^10 percent of the week's plan used/ });
  fireEvent.click(await button('Get a model'));
  expect(props.onGoTo).toHaveBeenCalledWith('models');
  fireEvent.click(await button('Nova'));
  await screen.findByText('of this week is used.');
});

test('choosing a Bot shows its work', async () => {
  show();
  await screen.findByText('75% of all work');
  fireEvent.click(await button('Sage, 25%'));
  await screen.findByText('25% of all work');
  expect((await button('Sage, 25%')).getAttribute('aria-pressed')).toBe('true');
});

test('a tip is sent once, and the answer takes its place', async () => {
  show();
  const press = await button('Make it daily');
  answers['/brok/app/save-daily'] = savingsWith({ ...daily, status: 'on', when: 'Every day at 9:00' });
  fireEvent.click(press);
  fireEvent.click(press);
  await screen.findByText('“Digest” now runs every day at 9:00');
  expect(sent).toEqual([{ address: '/brok/app/save-daily', body: { id: 'r1' } }]);
});

test('a tip that fails says why and stays', async () => {
  show();
  answers['/brok/app/save-daily'] = { error: 'That routine changed.' };
  fireEvent.click(await button('Make it daily'));
  expect((await screen.findByRole('alert')).textContent).toBe('That routine changed.');
  await waitFor(async () => expect((await button('Make it daily')).hasAttribute('disabled')).toBe(false));
});

test('a limit is saved for its own period only and shown as Brok kept it', async () => {
  const props = show();
  const [day] = await screen.findAllByPlaceholderText<HTMLInputElement>('No limit');
  if (!day) throw new Error('There is no field for a day');
  answers['/brok/bots'] = { caps: { day: 5, month: 9, spent: { day: 1, month: 2 } } };
  fireEvent.change(day, { target: { value: '5.00' } });
  fireEvent.blur(day);
  await waitFor(() => expect(day.value).toBe('5'));
  expect(sent).toEqual([{ address: '/brok/bots/caps', body: { day: '5.00' } }]);
  expect(props.onSaid).toHaveBeenCalledWith('Limits saved');
});

test('the warning can be switched off', async () => {
  show();
  const warning = await screen.findByRole('switch');
  await waitFor(() => expect(warning.getAttribute('aria-checked')).toBe('true'));
  fireEvent.click(warning);
  await waitFor(() => expect(warning.getAttribute('aria-checked')).toBe('false'));
  expect(sent).toEqual([{ address: '/brok/app/spike', body: { on: false } }]);
});

test('says what could not be loaded and shows the rest', async () => {
  answers['/brok/app/usage-week'] = { error: 'Claude did not answer' };
  show();
  await screen.findByText('Claude did not answer');
  await screen.findByText('Who used it');
  await screen.findByText('Limits');
});
