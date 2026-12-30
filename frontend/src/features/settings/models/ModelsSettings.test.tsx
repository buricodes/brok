import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Models, OpenModel } from '@shared/models.ts';
import { testModels } from '@/testing/models.ts';
import { ModelsSettings } from './ModelsSettings.tsx';

const openModel = (id: string, need: number, more: Partial<OpenModel> = {}): OpenModel => ({
  id,
  need,
  gb: need,
  note: 'Good with tools',
  ready: false,
  tools: true,
  ...more,
});

let models: Models;
let refusal: string;
let sent: { address: string; body: Record<string, unknown> }[];

function answerTo(address: string, body: Record<string, unknown>) {
  if (address === '/brok/app/models') return models;
  if (address === '/brok/app/usage-week') return { weekly: null, session: null, bots: {} };
  if (address.startsWith('/brok/usage-data')) return { main: 'brok', bots: [], days: [] };
  sent.push({ address, body });
  if (refusal) return { error: refusal };
  if (address === '/brok/app/key-models') return { models: ['alpha-1', 'beta-2'] };
  if (address === '/brok/app/model-choose')
    return { brain: { provider: '', ...(body.brain as object), name: 'Chosen', where: 'on test' } };
  if (address === '/brok/app/model-routines') return { routines: body.brain };
  if (address === '/brok/app/plan-out') return { how: body.how, model: '' };
  return { ok: true };
}

function show() {
  const props = { onGoTo: vi.fn(), onModelChanged: vi.fn(), onSaid: vi.fn() };
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ModelsSettings known={{ bots: [], mainBot: 'brok' }} {...props} />
    </QueryClientProvider>,
  );
  return props;
}

const pillOf = async (bot: string) => {
  await screen.findByText(bot);
  const pills = screen.getAllByRole('button', { name: /on your plan/ });
  const pill = pills[models.bots.findIndex(({ name }) => name === bot)];
  if (!pill) throw new Error(`${bot} has no model button`);
  return pill;
};
const openLists = () =>
  screen.getAllByRole('dialog', { name: 'Choose a model' }).filter(one => !one.hasAttribute('inert'));
const list = () => {
  const [open] = openLists();
  if (!open) throw new Error('No list is open');
  return open;
};
const press = (name: RegExp | string) => fireEvent.click(within(list()).getByRole('button', { name }));

beforeEach(() => {
  models = testModels();
  refusal = '';
  sent = [];
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.stubGlobal('fetch', (address: string, options?: { body: string }) =>
    Promise.resolve(Response.json(answerTo(address, options ? JSON.parse(options.body) : {}))),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('choosing a model changes that Bot only', async () => {
  const props = show();
  fireEvent.click(await pillOf('Nova'));
  press(/^Sonnet/);
  await screen.findByText('Chosen');
  expect(sent).toEqual([
    { address: '/brok/app/model-choose', body: { agentId: 'nova', brain: { via: 'plan', model: 'sonnet' } } },
  ]);
  expect(props.onModelChanged).toHaveBeenCalledWith('nova');
  expect(screen.getAllByRole('button', { name: /on your plan/ })).toHaveLength(1);
});

test('a refused choice says why and leaves the Bot as it was', async () => {
  refusal = 'No key for that';
  const props = show();
  fireEvent.click(await pillOf('Nova'));
  press(/^Sonnet/);
  await waitFor(() => expect(props.onSaid).toHaveBeenCalledWith('No key for that'));
  expect(props.onModelChanged).not.toHaveBeenCalled();
  expect(screen.queryByText('Chosen')).toBeNull();
});

test('Escape closes the list, goes back to the button and does not reach the window', async () => {
  const reached = vi.fn();
  document.addEventListener('keydown', reached);
  show();
  const pill = await pillOf('Nova');
  fireEvent.click(pill);
  fireEvent.keyDown(list(), { key: 'Escape' });
  document.removeEventListener('keydown', reached);
  expect(openLists()).toEqual([]);
  expect(document.activeElement).toBe(pill);
  expect(reached).not.toHaveBeenCalled();
});

test('a model from another service is found by searching', async () => {
  models.keys = [{ id: 'openrouter', name: 'OpenRouter' }];
  show();
  fireEvent.click(await pillOf('Brok'));
  press(/^API keys/);
  press(/^OpenRouter/);
  await within(list()).findByRole('button', { name: 'alpha-1' });
  fireEvent.change(within(list()).getByLabelText('Find a model'), { target: { value: 'BETA' } });
  expect(within(list()).queryByRole('button', { name: 'alpha-1' })).toBeNull();
  press('beta-2');
  await screen.findByText('Chosen');
  expect(sent.at(-1)?.body).toEqual({
    agentId: 'brok',
    brain: { via: 'key', provider: 'openrouter', model: 'beta-2' },
  });
});

test('a model that cannot use tools cannot be chosen', async () => {
  models.ollama = {
    ...models.ollama,
    running: true,
    models: [openModel('gemma:2b', 4, { ready: true, tools: false })],
  };
  show();
  fireEvent.click(await pillOf('Nova'));
  press(/^This computer/);
  expect(within(list()).getByRole('button', { name: /^gemma:2b/ })).toHaveProperty('disabled', true);
});

test('any model found on this computer can be chosen while Ollama is not running', async () => {
  models.found = [
    openModel('acme-chat', 8, { ready: true, source: 'disk' }),
    openModel('served-one', 0, { ready: true, source: '1234', note: 'Already running in LM Studio' }),
  ];
  show();
  await screen.findByText(/^acme-chat leaves about 9 GB free/);
  screen.getByText('2 models ready');
  screen.getByText('Already running in LM Studio');
  fireEvent.click(await pillOf('Nova'));
  press(/^This computer/);
  expect(within(list()).queryByRole('button', { name: /Ollama is not running/ })).toBeNull();
  press(/^acme-chat/);
  await waitFor(() =>
    expect(sent.at(-1)?.body).toEqual({
      agentId: 'nova',
      brain: { via: 'local', model: 'acme-chat', provider: 'disk' },
    }),
  );
});

test('a model whose program is missing is shown, says what it needs and cannot be chosen', async () => {
  models.found = [openModel('acme-chat', 8, { wants: 'llama.cpp' })];
  show();
  await screen.findByText('Needs llama.cpp');
  expect(screen.queryByRole('button', { name: 'Download' })).toBeNull();
  fireEvent.click(await pillOf('Nova'));
  press(/^This computer/);
  const option = within(list()).getByRole('button', { name: /^acme-chat.*needs llama\.cpp to run/ });
  expect(option).toHaveProperty('disabled', true);
});

test('says how an open model fits before it is downloaded', async () => {
  models.ollama = {
    ...models.ollama,
    running: true,
    models: [openModel('small', 8), openModel('tight', 21), openModel('huge', 70)],
  };
  show();
  await screen.findByText(/^small leaves about 9 GB free/);
  fireEvent.click(screen.getByRole('button', { name: /^tight/ }));
  screen.getByText(/^tight needs about 21 GB while it works/);
  fireEvent.click(screen.getByRole('button', { name: /^huge/ }));
  screen.getByText('huge needs about 70 GB, so it cannot run here.');
  screen.getByText('Needs more memory');
});

test('a download that failed says why and can be tried again', async () => {
  models.ollama = {
    ...models.ollama,
    running: true,
    models: [openModel('small', 8)],
    pull: { id: 'small', done: 0, total: 0, speed: 0, error: 'The disk is full' },
  };
  show();
  await screen.findByText('The disk is full');
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await waitFor(() => expect(sent).toEqual([{ address: '/brok/app/ollama-get', body: { id: 'small' } }]));
});

test('a server that does not answer keeps the address that was typed', async () => {
  refusal = 'No answer there';
  const props = show();
  const address = await screen.findByLabelText('Server address');
  fireEvent.change(address, { target: { value: 'http://127.0.0.1:1234/v1' } });
  fireEvent.click(screen.getByRole('button', { name: 'Connect' }));
  await waitFor(() => expect(props.onSaid).toHaveBeenCalledWith('No answer there'));
  expect(address).toHaveProperty('value', 'http://127.0.0.1:1234/v1');
});
