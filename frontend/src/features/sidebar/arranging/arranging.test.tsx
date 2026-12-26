import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Providers } from '@/app/Providers.tsx';
import { standInResizeObserver } from '@/testing/standInResizeObserver.ts';
import { Sidebar } from '../index.ts';
import type { SidebarBot, SidebarNews } from '../sidebar.ts';

const bot = (id: string, more: Partial<SidebarBot> = {}): SidebarBot => ({
  ...{ id, name: id, color: '', shape: '', members: null, isHidden: false, state: '', draft: '' },
  ...more,
});
const WORK = { id: 'work', name: 'Work', botIds: ['Dash', 'Ledger'], isClosed: false };
const usual: SidebarNews = {
  ...{ place: 'Brok', mainBot: 'Brok', inbox: 0, tasks: 0, meeting: null, isHiddenOpen: false },
  bots: ['Brok', 'Nova', 'Dash', 'Ledger', 'Patch'].map(id => bot(id)),
  arrangement: { pins: ['Nova', 'Brok'], groups: [WORK] },
};
const actions = {
  ...{ onOpenPlace: vi.fn(), onOpenBot: vi.fn(), onToggleHidden: vi.fn(), onShowAgain: vi.fn() },
  ...{ onPlaceBot: vi.fn(), onFoldGroup: vi.fn() },
};

const show = (news: Partial<SidebarNews> = {}) =>
  render(
    <Providers>
      <Sidebar news={{ ...usual, ...news }} {...actions} />
    </Providers>,
  );
function zone(name: string) {
  const found = document.querySelector<HTMLElement>(`[data-zone="${name}"]`);
  if (!found) throw new Error(`There is no part called ${name}`);
  return found;
}
const namesIn = (name: string) =>
  [...zone(name).querySelectorAll<HTMLElement>('[data-agent]')].map(({ dataset }) => dataset.agent);
const rowOf = (name: string) => screen.getByText(name).closest('button') as HTMLElement;

function pull(name: string, onto: Element) {
  const row = rowOf(name);
  document.elementFromPoint = () => onto;
  fireEvent.pointerDown(row, { clientX: 10, clientY: 10, isPrimary: true, pointerId: 1 });
  fireEvent.pointerMove(row, { clientX: 60, clientY: 90, pointerId: 1 });
  return row;
}

beforeEach(() => {
  standInResizeObserver();
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  HTMLElement.prototype.setPointerCapture = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

test('favourites come first, then the other Bots, then the groups', () => {
  show();
  expect([namesIn('top'), namesIn('list'), namesIn('work')]).toEqual([
    ['Nova', 'Brok'],
    ['Patch'],
    ['Dash', 'Ledger'],
  ]);
});

test('says how to keep a Bot at the top when nobody is there', () => {
  show({ arrangement: { pins: [], groups: [] } });
  expect(within(zone('top')).getByText('Drag a Bot here to keep it at the top')).toBeTruthy();
});

test('hidden Bots are in no part, and a group without Bots is not shown', () => {
  const bots = usual.bots.map(each => ({ ...each, isHidden: ['Nova', 'Dash', 'Ledger'].includes(each.id) }));
  show({ bots });
  expect(namesIn('top')).toEqual(['Brok']);
  expect(document.querySelector('[data-zone="work"]')).toBeNull();
});

test('a closed group keeps its Bots out of reach and says that one needs you', () => {
  const bots = usual.bots.map(each => (each.id === 'Dash' ? bot('Dash', { state: 'need' }) : each));
  show({ bots, arrangement: { pins: [], groups: [{ ...WORK, isClosed: true }] } });
  const group = screen.getByRole('button', { name: /Work/ });
  expect(group.getAttribute('aria-expanded')).toBe('false');
  expect(within(group).getByRole('img', { name: 'A Bot needs you' })).toBeTruthy();
  expect(screen.getByText('Dash').closest('[inert]')).toBeTruthy();
  fireEvent.click(group);
  expect(actions.onFoldGroup).toHaveBeenCalledExactlyOnceWith('work', false);
});

test('a Bot is dragged into a group without opening its chat', () => {
  show();
  const row = pull('Patch', zone('work'));
  expect(zone('work').className).toContain('bg-drop-zone');
  fireEvent.pointerUp(row, { clientX: 60, clientY: 90, pointerId: 1 });
  fireEvent.click(row);
  expect(actions.onPlaceBot).toHaveBeenCalledExactlyOnceWith('Patch', { kind: 'group', groupId: 'work' });
  expect(actions.onOpenBot).not.toHaveBeenCalled();
  fireEvent.click(row);
  expect(actions.onOpenBot).toHaveBeenCalledExactlyOnceWith('Patch');
});

test('a favourite lands in front of the one it is dropped on', () => {
  show();
  fireEvent.pointerUp(pull('Dash', rowOf('Brok')), { clientX: 60, clientY: 90, pointerId: 1 });
  expect(actions.onPlaceBot).toHaveBeenCalledExactlyOnceWith('Dash', { kind: 'top', before: 'Brok' });
});

test('Escape and dropping beside the list change nothing', () => {
  show();
  const row = pull('Patch', zone('work'));
  fireEvent.keyDown(window, { key: 'Escape' });
  fireEvent.pointerUp(row, { clientX: 60, clientY: 90, pointerId: 1 });
  fireEvent.pointerUp(pull('Patch', document.body), { clientX: 900, clientY: 90, pointerId: 1 });
  expect(actions.onPlaceBot).not.toHaveBeenCalled();
});

test('a small wobble while pressing still opens the chat', () => {
  show();
  const row = rowOf('Patch');
  fireEvent.pointerDown(row, { clientX: 10, clientY: 10, isPrimary: true, pointerId: 1 });
  fireEvent.pointerMove(row, { clientX: 13, clientY: 12, pointerId: 1 });
  fireEvent.pointerUp(row, { clientX: 13, clientY: 12, pointerId: 1 });
  fireEvent.click(row);
  expect(actions.onOpenBot).toHaveBeenCalledExactlyOnceWith('Patch');
});
