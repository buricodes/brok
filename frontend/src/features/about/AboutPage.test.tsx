import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import type { AboutLine } from '@shared/aboutYou.ts';
import { AboutPage } from './AboutPage.tsx';

const bot = (id: string, name: string) => ({ id, name, shape: '', color: '' });
const BOTS = [bot('brok', 'Brok'), bot('nova', 'Nova')];
const onSaid = vi.fn();
let lines: AboutLine[];
let asked: [string, Record<string, unknown>][];
let refusal: string;

function answerTo(action: string, input: Record<string, unknown>) {
  asked.push([action, input]);
  if (refusal && action !== 'about-you') return { error: refusal };
  if (action === 'about-write')
    lines = lines.map(line => (line.id === input.id ? { ...line, ...input } : line));
  if (action === 'about-allow')
    lines = lines.map(line => (line.id === input.id ? { ...line, bots: ['brok', 'nova'] } : line));
  if (action === 'about-remove') lines = lines.filter(({ id }) => id !== input.id);
  if (action === 'about-contacts') {
    lines = lines.map(line => ({ ...line, value: line.value || '4 March' }));
    return { lines, hasContacts: true, added: 1 };
  }
  return { lines, hasContacts: true };
}

async function show() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AboutPage bots={BOTS} mainBot="brok" userName="Sam" onSaid={onSaid} />
    </QueryClientProvider>,
  );
  await screen.findByRole('list');
}
const field = (name: string) => screen.getByLabelText<HTMLInputElement>(name);

beforeEach(() => {
  cleanup();
  onSaid.mockClear();
  asked = [];
  refusal = '';
  lines = [
    { id: 'name', label: 'Name', value: 'Sam Keller', bots: ['brok'] },
    { id: 'birthday', label: 'Birthday', value: '', bots: ['brok'] },
  ];
  vi.stubGlobal('fetch', (address: string, { body }: { body: string }) => {
    const action = address.split('/').at(-1) ?? '';
    const answer = answerTo(action, JSON.parse(body) as Record<string, unknown>);
    return Promise.resolve(Response.json(answer, { status: 'error' in answer ? 400 : 200 }));
  });
});

test('writes a line when the field is left, and only when it changed', async () => {
  await show();
  fireEvent.blur(field('Name'));
  fireEvent.change(field('Name'), { target: { value: ' Sam Miller ' } });
  fireEvent.blur(field('Name'));
  await waitFor(() => expect(asked.at(-1)).toEqual(['about-write', { id: 'name', value: 'Sam Miller' }]));
  expect(asked.filter(([action]) => action === 'about-write')).toHaveLength(1);
  await waitFor(() => expect(field('Name').value).toBe('Sam Miller'));
});

test('looks through the eyes of a Bot, and lets it see a line', async () => {
  await show();
  const eyes = within(screen.getByRole('group', { name: 'See it as' }));
  fireEvent.click(eyes.getByRole('button', { name: 'Nova' }));
  expect(screen.getByText(/^Nova sees 0 of 1 lines/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Nova may use Name' }));
  expect(await screen.findByText(/^Nova sees 1 of 1 lines/)).toBeTruthy();
  expect(asked.at(-1)).toEqual(['about-allow', { id: 'name', bot: 'nova', isAllowed: true }]);
});

test('takes a line away only after a second press', async () => {
  await show();
  fireEvent.click(screen.getByRole('button', { name: 'Remove Birthday' }));
  expect(asked.some(([action]) => action === 'about-remove')).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: 'Press again to remove Birthday' }));
  await waitFor(() => expect(screen.queryByLabelText('Birthday')).toBeNull());
});

test('shows what came from Contacts', async () => {
  await show();
  fireEvent.click(screen.getByRole('button', { name: 'Take it from Contacts' }));
  await waitFor(() => expect(field('Birthday').value).toBe('4 March'));
  expect(onSaid).toHaveBeenCalledWith('1 line taken from Contacts');
});

test('says why something was not saved and keeps what was typed', async () => {
  await show();
  refusal = 'Not now';
  fireEvent.change(field('Name'), { target: { value: 'Alex' } });
  fireEvent.blur(field('Name'));
  await waitFor(() => expect(onSaid).toHaveBeenCalledWith('Not now'));
  expect(field('Name').value).toBe('Alex');
});
