import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { AppRules, Apps } from '@shared/apps.ts';
import type { Plugins } from '@shared/plugins.ts';
import { testApp, testApps, testPlugins, testRules } from '@/testing/apps.ts';
import { AppsSettings } from './AppsSettings.tsx';
import type { TeamMember } from '@/lib/team.ts';

const KEY = 'made-up-key-123';
const BROK: TeamMember = { id: 'brok', name: 'Brok', color: 'pink', shape: 'pebble' };
const NOVA: TeamMember = { id: 'nova', name: 'Nova', color: 'cyan', shape: 'star' };

let apps: Apps;
let plugins: Plugins;
let rules: AppRules;
let refusal: string;
let queries: QueryClient;
let sent: { address: string; body: Record<string, unknown> }[];

function answerTo(address: string, body: Record<string, unknown>) {
  if (address === '/brok/app/apps') return apps;
  if (address === '/brok/plugins') return plugins;
  if (address === '/brok/app/app-rules') return rules;
  sent.push({ address, body });
  if (refusal) return { error: refusal };
  if (address === '/brok/plugins/add')
    return Object.keys(body.values as object).length
      ? { added: ['thing'] }
      : { needs: ['A_KEY'], name: 'thing' };
  if (address === '/brok/plugins/import-preview')
    return { name: 'Growth', tagline: '', bots: [], rooms: [], routines: [] };
  if (address === '/brok/plugins/import') return { team: 'Growth', bots: ['Zed'] };
  if (address === '/brok/plugins/team-key') return { key: KEY };
  if (address === '/brok/app/app-connect')
    return testApps([testApp(String(body.id ?? 'own-new'), { name: 'Linear', state: 'new', wait: true })]);
  if (address === '/brok/app/app-remove') return testApps([]);
  return { ok: true };
}

function show(team = [BROK, NOVA]) {
  const props = { readTeam: () => team, onTeamChanged: vi.fn(() => Promise.resolve()), onSaid: vi.fn() };
  queries = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const page = render(
    <QueryClientProvider client={queries}>
      <AppsSettings {...props} />
    </QueryClientProvider>,
  );
  return { ...props, ...page };
}
const button = (name: string | RegExp) => screen.findByRole('button', { name });
const press = async (name: string | RegExp) => fireEvent.click(await button(name));
async function openServers() {
  await screen.findByText('Your own servers');
  if (screen.queryByLabelText('Link or command')) return;
  const [first] = screen.getAllByRole('button', { name: 'Show' });
  if (first) fireEvent.click(first);
}
const cached = () =>
  JSON.stringify(
    queries
      .getQueryCache()
      .getAll()
      .map(query => query.state),
  );

beforeEach(() => {
  apps = testApps([testApp('notion')]);
  plugins = testPlugins();
  rules = testRules();
  refusal = '';
  sent = [];
  Element.prototype.scrollTo = vi.fn();
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.stubGlobal('fetch', (address: string, options?: { body: string }) =>
    Promise.resolve(Response.json(answerTo(address, options ? JSON.parse(options.body) : {}))),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('a face lets that Bot in, and a refusal puts it back', async () => {
  const { onSaid } = show();
  refusal = 'Not today';
  await press('Nova may use Notion');
  expect(sent).toEqual([{ address: '/brok/app/app-bots', body: { id: 'notion', bots: ['brok', 'nova'] } }]);
  await waitFor(() => expect(onSaid).toHaveBeenCalledWith('Not today'));
  await waitFor(async () =>
    expect((await button('Nova may use Notion')).getAttribute('aria-pressed')).toBe('false'),
  );
});

test('disconnecting an app asks first', async () => {
  show();
  await press('More for Notion');
  expect(await button('Disconnect Notion')).toBeTruthy();
  expect(sent).toEqual([]);
  await press('Keep it');
  expect(screen.queryByRole('button', { name: 'Disconnect Notion' })).toBeNull();
  await press('More for Notion');
  await press('Disconnect Notion');
  await screen.findByText(/Connect the apps you already use/);
  expect(sent).toEqual([{ address: '/brok/app/app-remove', body: { id: 'notion' } }]);
});

test('an app shows that it waits, then that it arrived', async () => {
  show();
  await press('Connect Linear');
  await screen.findByText('Finish in your browser');
  expect(sent).toEqual([{ address: '/brok/app/app-connect', body: { id: 'linear' } }]);
  apps = testApps([testApp('linear', { name: 'Linear' })]);
  void queries.invalidateQueries({ queryKey: ['apps'] });
  await screen.findByText('Only Brok', undefined, { timeout: 3000 });
});

test('only a real link is sent', async () => {
  show();
  await press('Paste a link');
  const field = screen.getByLabelText('Link to the app');
  const connect = screen.getByRole('button', { name: 'Connect' });
  fireEvent.change(field, { target: { value: 'javascript:alert(1)' } });
  fireEvent.click(connect);
  await screen.findByText('Enter a link that starts with https');
  expect(sent).toEqual([]);
  fireEvent.change(field, { target: { value: ' https://mcp.example.com/mcp ' } });
  fireEvent.click(connect);
  await waitFor(() =>
    expect(sent).toEqual([
      { address: '/brok/app/app-connect', body: { link: 'https://mcp.example.com/mcp' } },
    ]),
  );
});

test('a rule is shown at once and goes back when it is refused', async () => {
  show();
  await press(/^Notion, Only Brok/);
  const row = await screen.findByRole('group', { name: 'Write a page' });
  refusal = 'Not today';
  fireEvent.click(within(row).getByRole('button', { name: 'Always' }));
  await screen.findByText('Brok does 2 things by itself.');
  expect((await screen.findByRole('alert')).textContent).toBe('Not today');
  screen.getByText('Brok does 1 thing by itself and asks before 1 thing.');
  expect(sent).toEqual([
    { address: '/brok/app/app-rule', body: { id: 'notion', bot: 'brok', tools: ['write'], rule: 'always' } },
  ]);
});

test('removing a server or the team key asks first', async () => {
  show();
  await openServers();
  for (const remove of screen.getAllByRole('button', { name: 'Remove' })) fireEvent.click(remove);
  expect(sent).toEqual([]);
  await press('Remove files');
  await press('Remove team key');
  expect(sent).toEqual([
    { address: '/brok/plugins/remove', body: { name: 'files' } },
    { address: '/brok/plugins/team-key-clear', body: {} },
  ]);
});

test('a typed key is sent once, then emptied, and never kept', async () => {
  const { onSaid, unmount } = show();
  await openServers();
  const add = async () => {
    fireEvent.change(screen.getByLabelText('Link or command'), { target: { value: 'npx thing' } });
    await press('Add');
    return (await screen.findByLabelText('A_KEY')) as HTMLInputElement;
  };
  const field = await add();
  expect(field.type).toBe('password');
  expect(field.autocomplete).toBe('off');
  fireEvent.change(field, { target: { value: KEY } });
  await press('Add');
  await waitFor(() => expect(onSaid).toHaveBeenCalledWith('Added thing. Bots have it from their next turn.'));
  expect(sent.at(-1)?.body).toEqual({ text: 'npx thing', values: { A_KEY: KEY } });
  expect((await add()).value).toBe('');
  expect(cached()).not.toContain(KEY);
  expect(JSON.stringify(localStorage)).not.toContain(KEY);
  unmount();
  show();
  expect(((await screen.findByLabelText('Link or command')) as HTMLTextAreaElement).value).toBe('');
});

test('a team is looked at first, and its Bots show once it is added', async () => {
  const team = [BROK];
  const { onTeamChanged, onSaid } = show(team);
  onTeamChanged.mockImplementation(() => Promise.resolve(void team.push(NOVA)));
  fireEvent.change(await screen.findByLabelText('Link to a team'), { target: { value: ' ~/growth ' } });
  await press('Look inside');
  const add = await button('Add this team');
  expect(sent).toEqual([{ address: '/brok/plugins/import-preview', body: { source: '~/growth' } }]);
  fireEvent.click(add);
  await button('Nova may use Notion');
  expect(sent.at(-1)).toEqual({ address: '/brok/plugins/import', body: { source: '~/growth' } });
  expect(onSaid).toHaveBeenCalledWith('Added Growth: Zed');
});

test('a new team key is shown until the page is left', async () => {
  const { unmount } = show();
  await press('Replace');
  await screen.findByText(KEY);
  expect(cached()).not.toContain(KEY);
  unmount();
  show();
  await screen.findByText('Team key');
  expect(screen.queryByText(KEY)).toBeNull();
});

test('words from an app are plain text, and only safe pictures are loaded', async () => {
  const markup = '<img src=x onerror=alert(1)>';
  apps = testApps([testApp('notion', { fault: markup })]);
  const { container } = show([
    { ...BROK, avatarUrl: 'javascript:alert(1)' },
    { ...NOVA, avatarUrl: '/brok/nova.png' },
  ]);
  await screen.findByText(markup);
  expect(
    [...container.querySelectorAll('img:not([data-logo])')].map(image => image.getAttribute('src')),
  ).toEqual(['/brok/nova.png']);
});
