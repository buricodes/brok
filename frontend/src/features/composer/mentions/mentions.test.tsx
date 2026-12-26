import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { App, Apps } from '@shared/apps.ts';
import { Providers } from '@/app/Providers.tsx';
import { Composer } from '../Composer.tsx';
import { ThingShelf } from '../things/ThingShelf.ts';
import type { ComposerTools } from '../composer.ts';
import { askedMention } from './mentions.ts';

const mate = (id: string, name: string, purpose = '') => ({ id, name, purpose, color: '', shape: '' });
const NOVA = mate('nova', 'Nova');
const TEAM = [
  NOVA,
  mate('quill', 'Quill', 'Writes for you'),
  mate('quill2', 'Quill 2'),
  { ...mate('room', 'Launch'), members: [] },
];
const appOf = (id: string, name: string, change: Partial<App> = {}): App => ({
  ...{ id, kind: id, name, full: name, label: '', at: 1, bots: ['nova'], state: 'in' },
  ...{ wait: false, fault: '', ...change },
});
let apps: Apps;
let sent: { action: string; body: Record<string, unknown> }[];
const bodies = (action: string) => sent.filter(one => one.action === action).map(({ body }) => body);

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  sent = [];
  apps = {
    apps: [appOf('notion', 'Notion'), appOf('linear', 'Linear', { bots: [] })],
    catalog: [
      { id: 'notion', name: 'Notion', words: '' },
      { id: 'canva', name: 'Canva', words: '' },
    ],
    main: 'brok',
    faults: {},
  };
  vi.stubGlobal('fetch', async (address: string, { body }: RequestInit) => {
    const action = address.split('/').at(-1) ?? '';
    const given = JSON.parse(String(body)) as Record<string, unknown>;
    sent.push({ action, body: given });
    if (action === 'app-connect') apps = { ...apps, apps: [...apps.apps, appOf('canva', 'Canva')] };
    if (action === 'app-bots')
      apps = {
        ...apps,
        apps: apps.apps.map(app => (app.id === given.id ? { ...app, bots: ['nova'] } : app)),
      };
    return Response.json(action === 'send' ? { ok: true } : apps);
  });
  const tools = {
    ...{ onReady: vi.fn(), onLeave: vi.fn(), onNote: vi.fn(), onAdd: vi.fn(), onModel: vi.fn() },
    ...{ onFilmHow: vi.fn(), closeMenu: vi.fn(), saveDraft: vi.fn(), onDraft: vi.fn() },
    ...{ keepDraftFor: vi.fn(), shelf: new ThingShelf(), openedBot: () => 'nova' },
    ...{ isChatOpen: () => true, isWorking: () => false, takeBotFile: () => false },
  } satisfies ComposerTools;
  const news = { bot: NOVA, team: TEAM, mainBot: 'brok', isLive: false, model: '', films: '' };
  render(
    <Providers>
      <Composer news={news} tools={tools} />
    </Providers>,
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const field = () => screen.getByRole<HTMLTextAreaElement>('textbox');
const type = (words: string) => {
  field().focus();
  fireEvent.input(field(), { target: { value: words } });
};
const key = (name: string) => fireEvent.keyDown(field(), { key: name });
const choose = async (name: RegExp) => fireEvent.pointerDown(await screen.findByRole('option', { name }));

test.each([
  ['@', ''],
  ['Ask @Qu', 'qu'],
  ['sam@example.com', null],
  ['@ home', null],
  ['@quill  later', null],
])('%s asks for %s', (words, asked) => expect(askedMention(words)).toBe(asked));

test('an app at the start becomes a token and goes along with the words', async () => {
  type('@no');
  await screen.findByRole('option', { name: /Notion.*Find or write a page/ });
  key('Enter');
  expect(field().value).toBe('');
  expect(field().placeholder).toBe('What do you need from Notion?');
  key('Enter');
  expect(bodies('send')).toEqual([]);
  type('find the launch page');
  key('Enter');
  await waitFor(() => expect(bodies('send')[0]?.text).toBe('@Notion find the launch page'));
  expect(screen.queryByRole('button', { name: 'Remove Notion' })).toBeNull();
});

test('Backspace in an empty box takes the token away', () => {
  type('@quill');
  key('Tab');
  expect(screen.getByRole('button', { name: 'Remove Quill' })).toBeTruthy();
  key('Backspace');
  expect(screen.queryByRole('button', { name: 'Remove Quill' })).toBeNull();
});

test('in the middle of a sentence the name is written out', () => {
  type('Please ask @qui');
  key('Enter');
  expect(field().value).toBe('Please ask @Quill ');
});

test('Enter after picking sends, also when another name starts the same way', async () => {
  type('Please ask @qui');
  key('Enter');
  expect(screen.queryByRole('listbox')).toBeNull();
  key('Enter');
  await waitFor(() => expect(bodies('send')[0]?.text).toBe('Please ask @Quill'));
});

test('a second mention opens the list again', () => {
  type('Please ask @qui');
  key('Enter');
  type('Please ask @Quill and @qui');
  expect(screen.getByRole('option', { name: /Quill.*Writes/ })).toBeTruthy();
});

test('words typed while an app connects are kept', async () => {
  type('@canva');
  await screen.findByRole('option', { name: /Canva/ });
  key('Enter');
  type('@canva make a poster');
  await waitFor(() => expect(bodies('app-connect')).toHaveLength(1));
  await new Promise(resolve => setTimeout(resolve, 50));
  expect(field().value).toBe('@canva make a poster');
});

test('Escape closes the words about a wrong name', () => {
  type('@zzz');
  key('Escape');
  expect(screen.queryByText('No app or Bot with that name')).toBeNull();
});

test('the Bot itself and rooms are not offered, and a wrong name says so', async () => {
  type('@');
  await screen.findByRole('option', { name: /Quill.*Writes/ });
  expect(screen.queryByRole('option', { name: /^(Nova|Launch)/ })).toBeNull();
  type('@zzz');
  expect(screen.getByText('No app or Bot with that name')).toBeTruthy();
});

test('a new app is connected for this Bot and then chosen', async () => {
  type('@');
  await choose(/Canva.*Connect/);
  await screen.findByRole('button', { name: 'Remove Canva' });
  expect(bodies('app-connect')).toEqual([{ id: 'canva', bots: ['nova'] }]);
});

test('an app this Bot may not use yet is opened to it only when chosen', async () => {
  type('@lin');
  await screen.findByRole('option', { name: /Let Nova use it/ });
  expect(bodies('app-bots')).toEqual([]);
  key('Enter');
  await screen.findByRole('button', { name: 'Remove Linear' });
  expect(bodies('app-bots')).toEqual([{ id: 'linear', bots: ['nova'] }]);
});
