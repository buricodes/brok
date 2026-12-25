import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { standInBrok } from '@/testing/brok.ts';
import { Finder } from './index.ts';
import { markWords, rankThings } from './ranking.ts';
import type { Thing } from './things.ts';

const HOSTILE = '<img src=x onerror="window.broken=1">';
const thing = (group: Thing['group'], name: string, more: Partial<Thing> = {}): Thing => ({
  group,
  name,
  run: vi.fn(),
  ...more,
});
const nova = { id: 'nova', name: 'Nova', shape: '', color: '' };
const things = [
  thing('Bots', 'Nova', { bot: nova, note: 'Finds the news' }),
  thing('Do', 'New Bot', { icon: 'add' }),
  thing('Go to', 'Tasks'),
  thing('Settings', 'Notifications', { note: 'Bots' }),
];
const actions = {
  readThings: () => ({ things, mainBot: 'brok', mainName: 'Brok', chatWith: 'brok' }),
  nameOf: (id: string) => (id === 'nova' ? 'Nova' : undefined),
  onAsk: vi.fn(),
  onJump: vi.fn(),
  onChoose: vi.fn(),
  onClose: vi.fn(),
};
const answers: Record<string, unknown> = {};
let asked: ReturnType<typeof standInBrok>;

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  Element.prototype.scrollIntoView = vi.fn();
  answers.search = {
    messageMatches: [
      { agentId: 'nova', entryId: 'm1', snippet: HOSTILE, timestampMs: '1000' },
      { agentId: 'gone', entryId: 'm2', snippet: 'from a deleted Bot', timestampMs: '1000' },
    ],
  };
  asked = standInBrok(answers);
  render(<Finder {...actions} />);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const field = () => screen.getByRole('combobox');
const type = (value: string) => fireEvent.change(field(), { target: { value } });
const names = () => screen.getAllByRole('option').map(option => option.querySelector('[title]')?.textContent);
const pause = () => act(() => vi.advanceTimersByTimeAsync(200));

test('it opens with the field ready and a few first things', () => {
  expect(document.activeElement).toBe(field());
  expect(names()).toEqual(['Nova', 'New Bot', 'Tasks']);
});

test('one search is sent for quick typing, and what was said is only text', async () => {
  type('ab');
  type('img');
  await pause();
  expect(asked.mock.calls).toEqual([['search', { q: 'img' }]]);
  expect(names()[0]).toBe(HOSTILE);
  expect(document.querySelector('img')).toBeNull();
  expect(screen.queryByText('from a deleted Bot')).toBeNull();
});

test('the arrows go round and Enter chooses', () => {
  type('no');
  fireEvent.keyDown(field(), { key: 'ArrowUp' });
  fireEvent.keyDown(field(), { key: 'ArrowDown' });
  fireEvent.keyDown(field(), { key: 'Enter' });
  expect(actions.onChoose).toHaveBeenCalledWith(things[0]);
});

test('a question nothing answers can be asked', async () => {
  answers.search = { messageMatches: [] };
  type('what is on today');
  await pause();
  expect(names()).toEqual(['Ask Brok: what is on today']);
  fireEvent.click(screen.getByRole('option'));
  actions.onChoose.mock.lastCall?.[0].run();
  expect(actions.onAsk).toHaveBeenCalledWith('what is on today');
});

test('Escape and a press outside close it', () => {
  fireEvent.keyDown(field(), { key: 'Escape' });
  const outside = screen.getByRole('dialog').parentElement;
  if (outside) fireEvent.click(outside);
  fireEvent.click(screen.getByRole('dialog'));
  expect(actions.onClose).toHaveBeenCalledTimes(2);
});

test('names that start with the words come first', () => {
  const list = [thing('Settings', 'About tasks'), thing('Go to', 'Tasks'), thing('Do', 'Else')];
  expect(rankThings(list, ['tas'], []).map(({ name }) => name)).toEqual(['Tasks', 'About tasks']);
});

test('found letters are marked, with or without accents', () => {
  expect(markWords('Café bar', 'cafe')).toEqual([
    { text: 'Café', isMarked: true },
    { text: ' bar', isMarked: false },
  ]);
});
