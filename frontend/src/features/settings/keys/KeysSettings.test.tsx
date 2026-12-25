import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Account } from '@shared/accounts.ts';
import type { KeyService } from '@shared/keys.ts';
import { KeysSettings } from './KeysSettings.tsx';

const GROQ_KEY = 'gsk_made-up';

const service = (id: string, name: string, more: Partial<KeyService> = {}): KeyService => ({
  id,
  name,
  url: `https://example.com/${id}`,
  last4: '',
  does: ['thinking'],
  uses: [],
  ...more,
});
const account = (id: string, more: Partial<Account> = {}): Account => ({
  id,
  kind: 'brok',
  current: false,
  label: id,
  limit: null,
  status: { loggedIn: true, plan: 'max' },
  ...more,
});

let services: KeyService[];
let accounts: Account[];
let signingIn: string[];
let refusal: string;
let sent: { address: string; body: Record<string, unknown> }[];

function answerTo(address: string, body: Record<string, unknown>) {
  if (address === '/brok/app/keys') return { keys: services };
  if (address === '/brok/accounts') return { accounts, signingIn };
  if (address === '/brok/accounts-usage') return { mine: [{ label: 'Week (all models)', percent: 85 }] };
  if (address === '/brok/media')
    return { providers: [{ id: 'google', imageModel: 'picture-1', videoModel: 'film-1' }] };
  sent.push({ address, body });
  if (refusal) return { error: refusal };
  if (address === '/brok/app/key-add') return { id: 'groq' };
  if (address === '/brok/accounts/add') return { id: 'new' };
  if (address === '/brok/media/set')
    return { providers: [{ id: 'google', imageModel: 'picture-2', videoModel: 'film-1' }] };
  return { ok: true };
}

function show() {
  const props = { onGoTo: vi.fn(), onAccountChanged: vi.fn(), onSaid: vi.fn() };
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <KeysSettings {...props} />
    </QueryClientProvider>,
  );
  return props;
}

const press = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }));
const typeKey = (value: string) =>
  fireEvent.change(screen.getByLabelText('Paste any key'), { target: { value } });
const rowOf = async (name: string) =>
  within(await screen.findByRole('row', { name: new RegExp(`^${name}`) }));

beforeEach(() => {
  services = [
    service('groq', 'Groq'),
    service('google', 'Google Gemini', { last4: 'ab12', does: ['thinking', 'pictures'], uses: ['pictures'] }),
  ];
  accounts = [account('mine', { current: true }), account('other')];
  signingIn = [];
  refusal = '';
  sent = [];
  Element.prototype.scrollTo = vi.fn();
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.stubGlobal('fetch', (address: string, options?: { body: string }) =>
    Promise.resolve(Response.json(answerTo(address, options ? JSON.parse(options.body) : {}))),
  );
});
afterEach(() => {
  for (const button of screen.queryAllByRole('button', { name: 'Close' })) fireEvent.click(button);
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('knows whose key it is and saves it only when asked', async () => {
  show();
  await rowOf('Groq');
  typeKey(GROQ_KEY);
  screen.getByText('This is a Groq key');
  expect(sent).toEqual([]);
  await press('Check and save');
  expect(sent).toEqual([{ address: '/brok/app/key-add', body: { key: GROQ_KEY, service: '' } }]);
  await waitFor(() => expect(screen.getByLabelText('Paste any key')).toHaveProperty('value', ''), {
    timeout: 2000,
  });
});

test('a key Brok does not know can be saved for a chosen service', async () => {
  show();
  const groq = await rowOf('Groq');
  typeKey('mystery-key');
  screen.getByText('Brok does not know this key');
  expect(screen.queryByRole('button', { name: 'Check and save' })).toBeNull();
  fireEvent.click(groq.getByRole('button', { name: 'Add' }));
  screen.getByPlaceholderText('Paste your Groq key');
  typeKey('mystery-key');
  await press('Check and save');
  expect(sent.at(-1)?.body).toEqual({ key: 'mystery-key', service: 'groq' });
});

test('a refused key stays in the field and says why', async () => {
  refusal = 'Groq did not accept that key.';
  const props = show();
  await rowOf('Groq');
  typeKey(GROQ_KEY);
  await press('Check and save');
  await waitFor(() => expect(props.onSaid).toHaveBeenCalledWith(refusal));
  expect(screen.getByLabelText('Paste any key')).toHaveProperty('value', GROQ_KEY);
  screen.getByRole('button', { name: 'Check and save' });
});

test('a key is removed only after a second press', async () => {
  show();
  fireEvent.click((await rowOf('Google Gemini')).getByRole('button', { name: 'Manage' }));
  const link = await screen.findByRole('link', { name: 'See it on Google Gemini' });
  const line = within(link.parentElement as HTMLElement);
  fireEvent.click(line.getByRole('button', { name: 'Remove' }));
  expect(sent).toEqual([]);
  await press('Remove Google Gemini key');
  await waitFor(() => expect(sent).toEqual([{ address: '/brok/app/key-remove', body: { id: 'google' } }]));
});

test('another model for pictures is kept', async () => {
  const props = show();
  fireEvent.click((await rowOf('Google Gemini')).getByRole('button', { name: 'Manage' }));
  const model = await screen.findByLabelText('Model for pictures');
  fireEvent.change(model, { target: { value: ' picture-2 ' } });
  fireEvent.keyDown(model, { key: 'Enter' });
  await waitFor(() => expect(props.onSaid).toHaveBeenCalledWith('Saved'));
  expect(sent.at(-1)?.body).toEqual({ models: { 'google.image': 'picture-2' } });
  await waitFor(() => expect(model).toHaveProperty('value', 'picture-2'));
});

test('the account in use cannot be removed or chosen again', async () => {
  show();
  await screen.findByText('Max plan, your Bots run on this one');
  screen.getByText('85% of the week used');
  expect(screen.getAllByRole('button', { name: 'Remove' })).toHaveLength(1);
  expect(screen.getAllByRole('button', { name: 'Use this one' })).toHaveLength(1);
});

test('choosing an account moves the Bots to that one', async () => {
  const props = show();
  await press('Use this one');
  await waitFor(() => expect(props.onAccountChanged).toHaveBeenCalledOnce());
  expect(sent).toEqual([{ address: '/brok/accounts/select', body: { id: 'other' } }]);
  expect(props.onSaid).toHaveBeenCalledWith('Switched. Your Bots keep their chats.');
});

test('a refused switch says why and changes nothing', async () => {
  refusal = 'That account is not signed in';
  const props = show();
  await press('Use this one');
  await waitFor(() => expect(props.onSaid).toHaveBeenCalledWith(refusal));
  expect(props.onAccountChanged).not.toHaveBeenCalled();
});

test('an account is signed out only after a second press', async () => {
  show();
  await press('Remove');
  expect(sent).toEqual([]);
  await press('Sign out and remove');
  expect(sent).toEqual([{ address: '/brok/accounts/remove', body: { id: 'other' } }]);
});

test('an account without a plan name does not break the page', async () => {
  accounts = [account('bare', { status: { loggedIn: true } })];
  show();
  await screen.findByText('bare');
});

test('a new account is followed until the browser is done', async () => {
  const props = show();
  await screen.findByText('other');
  vi.useFakeTimers();
  signingIn = ['new'];
  fireEvent.click(screen.getByRole('button', { name: 'Add an account' }));
  await vi.advanceTimersByTimeAsync(3100);
  screen.getByText('Finish signing in in your browser');
  signingIn = [];
  accounts = [...accounts, account('new')];
  await vi.advanceTimersByTimeAsync(3100);
  expect(props.onSaid).toHaveBeenCalledWith('Account added. Choose Use this one to move your Bots to it.');
  expect(screen.queryByText('Finish signing in in your browser')).toBeNull();
});
