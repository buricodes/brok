import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Providers } from '@/app/Providers.tsx';
import { standInResizeObserver } from '@/testing/standInResizeObserver.ts';
import { standInNews } from '@/testing/news.tsx';
import { Sidebar } from './index.ts';
import type { SidebarBot, SidebarNews } from './sidebar.ts';

const { Follow, put } = standInNews<SidebarNews>();

const HOSTILE = '<img src=x onerror="window.broken=1">';
const bot = (id: string, more: Partial<SidebarBot> = {}): SidebarBot => ({
  id,
  name: id,
  color: '',
  shape: '',
  members: null,
  isHidden: false,
  state: '',
  draft: '',
  ...more,
});
const usual: SidebarNews = {
  place: 'Brok',
  mainBot: 'Brok',
  bots: [bot('Brok'), bot('Nova')],
  arrangement: { pins: [], groups: [] },
  inbox: 0,
  tasks: 0,
  meeting: null,
  isHiddenOpen: false,
};

const actions = {
  onOpenPlace: vi.fn(),
  onOpenBot: vi.fn(),
  onToggleHidden: vi.fn(),
  onShowAgain: vi.fn(),
  onPlaceBot: vi.fn(),
  onFoldGroup: vi.fn(),
};

function show(news: Partial<SidebarNews> = {}) {
  put({ ...usual, ...news });
  return render(
    <Providers>
      <Follow>{news => <Sidebar news={news} {...actions} />}</Follow>
    </Providers>,
  ).container;
}
const rowOf = (name: string) => screen.getByText(name).closest('[data-agent], [data-page]') as HTMLElement;

beforeEach(() => {
  standInResizeObserver();
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('lists the places and the Bots, and marks the open one', () => {
  const drawn = show();
  expect(drawn.querySelectorAll('[data-page]')).toHaveLength(7);
  expect(drawn.querySelectorAll('[data-agent]')).toHaveLength(2);
  expect(drawn.querySelectorAll('[data-open]')).toHaveLength(1);
  expect(rowOf('Brok').hasAttribute('data-open')).toBe(true);
});

test('says who is working and which chat holds a draft', () => {
  show({
    bots: [bot('Nova', { state: 'work', draft: 'not shown' }), bot('Sage', { draft: `${HOSTILE} and more` })],
  });
  expect(rowOf('Nova').textContent).toBe('NovaWorking…');
  expect(rowOf('Sage').textContent).toBe(`SageDraft: ${HOSTILE.slice(0, 30)}`);
});

test('shows names and drafts as plain words and refuses unsafe pictures', () => {
  const drawn = show({ bots: [bot('one', { name: HOSTILE, avatarUrl: 'javascript:alert(1)' })] });
  expect(screen.getByText(HOSTILE)).toBeTruthy();
  expect(drawn.querySelector('img')).toBeNull();
});

test('counts what waits and follows the news', async () => {
  show();
  expect(rowOf('Inbox').textContent).toBe('Inbox');
  await act(async () => {
    put({ ...usual, inbox: 4, tasks: 2, meeting: { clock: '12:05', isPaused: true } });
  });
  await waitFor(() => expect(rowOf('Inbox').textContent).toBe('Inbox4'));
  expect(rowOf('Tasks').textContent).toBe('Tasks2');
  expect(rowOf('Meeting notes').textContent).toBe('Meeting notes12:05');
});

test('keeps hidden Bots folded away until asked', async () => {
  const bots = [bot('Brok'), bot('Sage', { isHidden: true, state: 'new' })];
  show({ bots });
  expect(screen.getByText('1 hidden').getAttribute('aria-expanded')).toBe('false');
  expect(screen.getByText('Sage').closest('[inert]')).toBeTruthy();
  await act(async () => {
    put({ ...usual, bots, isHiddenOpen: true });
  });
  await waitFor(() => expect(screen.getByText('Sage').closest('[inert]')).toBeNull());
  fireEvent.click(screen.getByRole('button', { name: 'Show Sage again' }));
  expect(actions.onShowAgain).toHaveBeenCalledExactlyOnceWith('Sage');
});
