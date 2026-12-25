import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { LibraryItem } from '@shared/library.ts';
import { LibraryPage } from './LibraryPage.tsx';

const ATTACK = '<img src=x onerror=alert(1)>';
const NOVA = { id: 'nova', name: 'Nova', shape: '', color: '' };

const item = (id: string, more: Partial<LibraryItem> = {}): LibraryItem => ({
  id,
  file: `/x/${id}`,
  kind: 'doc',
  title: id,
  name: `${id}.md`,
  bot: 'nova',
  from: '',
  at: Date.now(),
  v: 1,
  size: 1,
  len: 0,
  ...more,
});

let items: LibraryItem[];
let refusal: string;
let sent: { action: string; body: unknown }[];

function answerTo(action: string, body: { id?: string; on?: boolean }) {
  sent.push({ action, body });
  if (refusal) return { error: refusal };
  if (action === 'library') return { items, pins: [] };
  if (action === 'library-find') return { ids: ['Budget'] };
  return { pins: body.on ? [body.id] : [] };
}

function show() {
  const props = { onLibrary: vi.fn(), onOpen: vi.fn(), onProblem: vi.fn() };
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <LibraryPage bots={[NOVA]} mainBot="nova" {...props} />
    </QueryClientProvider>,
  );
  return props;
}

beforeEach(() => {
  items = [item('Budget'), item('Plan'), item('Holiday', { kind: 'picture', name: 'holiday.png' })];
  refusal = '';
  sent = [];
  localStorage.clear();
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe = vi.fn();
      disconnect = vi.fn();
    },
  );
  vi.stubGlobal('fetch', (address: string, options: { body: string }) =>
    Promise.resolve(Response.json(answerTo(address.split('/').at(-1) ?? '', JSON.parse(options.body)))),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('opens the file that is pressed', async () => {
  const props = show();
  fireEvent.click(await screen.findByRole('button', { name: 'Open Plan' }));
  expect(props.onOpen).toHaveBeenCalledWith(items[1]);
});

test('a name is only ever text, also when it holds code', async () => {
  items = [item(ATTACK)];
  show();
  await screen.findByText(ATTACK);
  expect(document.querySelector('[onerror]')).toBeNull();
});

test('an address made from a file name cannot leave Brok', async () => {
  items = [item('odd', { file: '//elsewhere.example/a.png?x=1&path=/b', kind: 'picture' })];
  show();
  await screen.findByText('odd');
  const picture = document.querySelector('article img')?.getAttribute('src') ?? '';
  expect(new URL(picture, 'http://brok.local').host).toBe('brok.local');
  expect(new URL(picture, 'http://brok.local').searchParams.get('path')).toBe(items[0]?.file);
});

test('pins a file, and says why when it is refused', async () => {
  const props = show();
  const pin = await screen.findByRole('button', { name: 'Pin Plan' });
  fireEvent.click(pin);
  await waitFor(() => expect(pin.getAttribute('aria-pressed')).toBe('true'));
  expect(sent.at(-1)).toEqual({ action: 'library-pin', body: { id: 'Plan', on: true } });
  refusal = 'Not now';
  fireEvent.click(pin);
  await waitFor(() => expect(props.onProblem).toHaveBeenCalledWith('Not now'));
  expect(pin.getAttribute('aria-pressed')).toBe('true');
});

test('finds files by what is in them, after the typing stops', async () => {
  show();
  await screen.findByText('Plan');
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'rent' } });
  screen.getByText(/Nothing here matches “rent”/);
  await screen.findByText('Budget');
  expect(screen.queryByText('Plan')).toBeNull();
  expect(sent.filter(({ action }) => action === 'library-find')).toHaveLength(1);
});

test('shows one kind, and everything again', async () => {
  show();
  fireEvent.click(await screen.findByRole('button', { name: 'Pictures 1' }));
  expect(screen.queryByText('Plan')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'All 3' }));
  screen.getByText('Plan');
});

test('an empty library and a failed one say so', async () => {
  items = [];
  show();
  await screen.findByText('Nothing here yet');
  cleanup();
  refusal = 'Brok did not answer';
  show();
  expect((await screen.findByRole('alert')).textContent).toBe('Brok did not answer');
});
