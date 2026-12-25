import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Providers } from '@/app/Providers.tsx';
import { standInNews } from '@/testing/news.tsx';
import { FindBar, type FindNews } from './FindBar.tsx';

const { Follow, put } = standInNews<FindNews>();

const onClose = vi.fn();
const onEarlierMessages = vi.fn();
const news: FindNews = { isOpen: true, opening: 1, drawing: 0, hasMore: false };
const rows = document.createElement('div');

function tell(change: FindNews) {
  put(change);
  return act(() => new Promise(resolve => setTimeout(resolve, 5)));
}
function say(...messages: string[]) {
  rows.replaceChildren(
    ...messages.map(words => {
      const message = document.createElement('div');
      message.dataset.words = '';
      message.textContent = words;
      return message;
    }),
  );
}

beforeEach(async () => {
  vi.clearAllMocks();
  rows.id = 'rows';
  say('One tea', 'one more', 'the last ONE');
  document.body.append(rows);
  render(
    <Providers>
      <Follow>
        {news => <FindBar news={news} onClose={onClose} onEarlierMessages={onEarlierMessages} />}
      </Follow>
    </Providers>,
  );
  await tell(news);
});
afterEach(() => {
  cleanup();
  rows.remove();
});

const field = () => screen.getByLabelText('Find in chat');
const type = (value: string) => fireEvent.change(field(), { target: { value } });
const found = () => screen.getByRole('status').textContent;

test('it starts at the newest match and Enter goes to earlier ones', () => {
  type('one');
  expect(found()).toBe('3 of 3');
  fireEvent.keyDown(field(), { key: 'Enter' });
  expect(found()).toBe('2 of 3');
  fireEvent.keyDown(field(), { key: 'Enter', shiftKey: true });
  fireEvent.keyDown(field(), { key: 'Enter', shiftKey: true });
  expect(found()).toBe('1 of 3');
});

test('words on buttons are not found', () => {
  const button = document.createElement('button');
  button.textContent = 'one';
  rows.firstElementChild?.append(button);
  type('one');
  expect(found()).toBe('3 of 3');
});

test('new messages are searched without losing the place', async () => {
  type('one');
  fireEvent.keyDown(field(), { key: 'Enter' });
  say('One tea', 'one more', 'the last ONE', 'one again');
  await tell({ ...news, drawing: 1 });
  expect(found()).toBe('2 of 4');
});

test('earlier messages are offered only when there are some', async () => {
  type('zebra');
  expect(found()).toBe('No matches');
  await tell({ ...news, hasMore: true });
  expect(found()).toBe('Not in loaded messages');
  fireEvent.click(screen.getByRole('button', { name: 'Load earlier' }));
  expect(onEarlierMessages).toHaveBeenCalledOnce();
});

test('Escape closes it and the words are kept for next time', async () => {
  type('one');
  fireEvent.keyDown(field(), { key: 'Escape' });
  expect(onClose).toHaveBeenCalledOnce();
  await tell({ ...news, isOpen: false });
  expect(screen.queryByRole('search')).toBeNull();
  await tell({ ...news, opening: 2 });
  expect(field().getAttribute('value')).toBe('one');
  expect(document.activeElement).toBe(field());
  expect(found()).toBe('3 of 3');
});
