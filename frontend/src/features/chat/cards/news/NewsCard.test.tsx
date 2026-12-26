import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import type { NewsNote } from '@shared/postedCards.ts';
import { row } from '../../testing.ts';
import { asked, showCard, startAgain } from '../testing.tsx';
import { weekOf } from './newsWords.ts';

const items = [
  { headline: 'First.', more: ['One.', 'Two.'] },
  { headline: 'Second.', more: ['Three.', 'Four.'] },
];
const show = (more: Partial<NewsNote> = {}) =>
  showCard(
    row('news', {
      kind: 'send-message',
      timestampMs: Date.now(),
      message: { type: 'news-card', news: { items, level: 2, learnt: [], ...more } },
    }),
  );
const shown = () => screen.getAllByRole('listitem').map(({ textContent }) => textContent);

beforeEach(startAgain);

test('grows from headlines to everything', () => {
  show();
  const slide = (value: string) => fireEvent.change(screen.getByRole('slider'), { target: { value } });
  expect(shown()).toEqual(['First. One.', 'Second. Three.']);
  slide('0');
  expect(shown()).toEqual(['First.', 'Second.']);
  slide('4');
  expect(shown()).toEqual(['First. One. Two.', 'Second. Three. Four.']);
  expect(screen.getByRole('slider').getAttribute('aria-valuetext')).toBe('Everything');
});

test('keeps the length, or leaves it', async () => {
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Like this every day' }));
  await vi.waitFor(() => expect(asked).toHaveLength(1));
  await vi.waitFor(() =>
    expect(screen.getByRole('button', { name: 'Not now' })).toHaveProperty('disabled', false),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
  await vi.waitFor(() => expect(asked.map(({ input }) => input.level)).toEqual([2, null]));
});

test('once settled it only asks again when the slider moves', () => {
  show({ isSettled: true });
  expect(screen.queryByRole('button')).toBeNull();
  fireEvent.change(screen.getByRole('slider'), { target: { value: '1' } });
  expect(screen.getByRole('button', { name: 'Like this every day' })).toBeTruthy();
});

test('the week starts on Monday, also on a Sunday', () => {
  const sunday = new Date('2026-12-27T12:00').getTime();
  const days = weekOf(sunday, [{ at: new Date('2026-12-23T09:00').getTime(), words: 'Shorter' }]);
  expect(days.map(({ name }) => name).join()).toBe('Mon,Tue,Wed,Thu,Fri,Sat,Sun');
  expect(days[2]?.learnt).toBe('Shorter');
  expect(days[6]?.isToday).toBe(true);
});
