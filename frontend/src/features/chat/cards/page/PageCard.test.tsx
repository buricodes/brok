import { fireEvent, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import type { PageNews } from '@shared/pages.ts';
import { cardBox, HOSTILE } from '../testing.tsx';

const page: PageNews = { id: 'pg_1', title: 'My plan', v: 1, what: '', at: 1, look: 0 };
const show = (change: Partial<PageNews>) =>
  cardBox().show({ type: 'page-card', card: { ...page, ...change } });

test.each([
  [{}, 'A page for you'],
  [{ deck: 'calm' as const, slides: 1 }, '1 slide for you'],
  [{ deck: 'calm' as const, slides: 4 }, '4 slides for you'],
  [{ v: 2 }, 'Changed'],
  [{ v: 2, what: HOSTILE }, HOSTILE],
])('says what happened to the page', (change, words) => {
  const { container } = show(change);
  expect(screen.getByText(words)).toBeTruthy();
  expect(container.querySelector('img')).toBeNull();
});

test('opens beside the chat', () => {
  const openPage = vi.fn();
  cardBox({ openPage }).show({ type: 'page-card', card: page });
  fireEvent.click(screen.getByRole('button'));
  expect(openPage).toHaveBeenCalledExactlyOnceWith('pg_1');
});
