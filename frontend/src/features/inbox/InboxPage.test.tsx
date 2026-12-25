import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { InboxItem, Waiting } from '@shared/inbox.ts';
import { showWithQueries, standInForBrok, TEAM, type Sent } from '@/testing/access.tsx';
import { InboxPage } from './InboxPage.tsx';
import type { MenuOf } from './itemMenu.ts';

const item = (id: string, more: Partial<InboxItem> = {}): InboxItem => ({
  id,
  at: Date.now(),
  botId: 'nova',
  botName: 'Nova',
  section: 'heads',
  title: id,
  message: `About ${id}`,
  level: 'info',
  ...more,
});
const need = (kind: string): Waiting => ({
  id: kind,
  kind,
  botId: 'nova',
  botName: 'Nova',
  summary: `Please ${kind}`,
  requestId: `ask-${kind}`,
  ts: Date.now(),
});

let items: InboxItem[];
let needs: Waiting[];
let sent: Sent[];
let refuse: boolean;

function answerTo({ action, body }: Sent) {
  if (action === '/brok/inbox') return { items, needs };
  if (action === '/brok/bots') return { main: 'brok', bots: TEAM.team };
  sent.push({ action, body });
  if (action === '/brok/inbox/remove') items = items.filter(({ id }) => id !== body.id);
  return action.startsWith('/rpc') && refuse ? { code: 'gone' } : { ok: true };
}

beforeEach(() => {
  items = [item('Prices'), item('Weather'), item('Post', { feed: true })];
  needs = [];
  sent = [];
  refuse = false;
  Element.prototype.scrollIntoView = vi.fn();
  standInForBrok(answerTo);
});
afterEach(cleanup);

function show(wanted?: string) {
  const menu: { of: MenuOf | null } = { of: null };
  const onOpenChat = vi.fn();
  const foldAway = vi.fn(() => Promise.resolve());
  showWithQueries(
    <InboxPage
      wanted={wanted}
      onMenu={menuOf => (menu.of = menuOf)}
      onOpenChat={onOpenChat}
      foldAway={foldAway}
    />,
  );
  return { menu, onOpenChat, foldAway };
}
const rowOf = async (id: string) => (await screen.findByText(id)).closest('button') as HTMLElement;
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

test('an item is marked as read once, however often it is opened', async () => {
  show();
  fireEvent.click(await rowOf('Prices'));
  fireEvent.click(screen.getByTitle('Close (Esc)'));
  fireEvent.click(await rowOf('Prices'));
  expect(sent).toEqual([{ action: '/brok/inbox/read', body: { id: 'Prices' } }]);
});

test('opening at an item in the Feed shows the Feed and marks only that one', async () => {
  show('Post');
  await screen.findByRole('heading', { name: 'Post' });
  expect(screen.queryByText('Weather')).toBeNull();
  expect(sent).toEqual([{ action: '/brok/inbox/read', body: { id: 'Post' } }]);
});

test('Delete in the menu is risky, removes the item and folds the row away', async () => {
  const { menu, foldAway } = show();
  const row = await rowOf('Prices');
  const offered = menu.of?.(row)?.items ?? [];
  expect(offered.map(({ label }) => label)).toEqual(['Open', 'Mark read', "Open Nova's chat", 'Delete']);
  expect(offered.map(({ risky }) => !!risky)).toEqual([false, false, false, true]);
  expect(sent).toEqual([]);
  await offered[3]?.run();
  expect(foldAway).toHaveBeenCalledWith(row);
  expect(sent).toEqual([{ action: '/brok/inbox/remove', body: { id: 'Prices' } }]);
  await waitFor(() => expect(screen.queryByText('Prices')).toBeNull());
});

test.each([
  ['Allow', 1],
  ['Deny', 2],
  ['Always allow', 3],
])('%s answers the request with %i', async (name, resolution) => {
  needs = [need('approval')];
  show();
  fireEvent.click(await rowOf('Please approval'));
  press(name);
  await waitFor(() => expect(sent).toHaveLength(1));
  expect(sent[0]?.body).toEqual({ requestId: 'ask-approval', groupRequestIds: [], resolution });
});

test('something a Bot waits for cannot be deleted', async () => {
  needs = [need('memory')];
  const { menu } = show();
  const row = await rowOf('Please memory');
  expect(menu.of?.(row)?.items.map(({ label }) => label)).toEqual(['Open', "Open Nova's chat"]);
  fireEvent.click(row);
  fireEvent.keyDown(row, { key: 'e' });
  press('Discard');
  await waitFor(() =>
    expect(sent).toEqual([{ action: '/brok/memory', body: { id: 'memory', keep: false } }]),
  );
});

test('keys move, delete and close, but never while writing', async () => {
  show();
  const row = await rowOf('Prices');
  fireEvent.pointerDown(row);
  fireEvent.keyDown(document.body, { key: 'j' });
  await screen.findByRole('heading', { name: 'Prices' });
  const reply = screen.getByPlaceholderText(/^Reply to Nova/);
  fireEvent.keyDown(reply, { key: 'e' });
  expect(sent.map(({ action }) => action)).toEqual(['/brok/inbox/read']);
  fireEvent.keyDown(document.body, { key: 'e' });
  await screen.findByRole('heading', { name: 'Weather' });
  fireEvent.keyDown(document.body, { key: 'Escape' });
  expect(screen.queryByRole('heading', { name: 'Weather' })).toBeNull();
});

test('keys pressed elsewhere in the window do nothing here', async () => {
  show();
  await rowOf('Prices');
  fireEvent.keyDown(document.body, { key: 'j' });
  expect(sent).toEqual([]);
});

test('a reply that was refused stays in the box', async () => {
  refuse = true;
  show();
  fireEvent.click(await rowOf('Prices'));
  const box = screen.getByPlaceholderText<HTMLTextAreaElement>(/^Reply to Nova/);
  fireEvent.change(box, { target: { value: 'Thanks' } });
  fireEvent.keyDown(box, { key: 'Enter' });
  await screen.findByText('That did not send. Try again.');
  expect(box.value).toBe('Thanks');
  expect(sent.at(-1)?.body).toMatchObject({
    agentId: 'nova',
    text: 'About your inbox update "Prices":\n\nThanks',
  });
});

test('hostile titles and messages stay words', async () => {
  const attack = '<img src=x onerror=alert(1)>';
  items = [item('bad', { title: attack, message: `${attack} [x](javascript:alert(1))`, botName: attack })];
  show('bad');
  await screen.findByRole('heading', { name: attack });
  expect(document.querySelector('img, a')).toBeNull();
});
