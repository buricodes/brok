import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import type { SpaceAsk } from '@shared/postedCards.ts';
import { DAY } from '@/lib/times.ts';
import { row } from '../../testing.ts';
import { asked, showCard, startAgain } from '../testing.tsx';
import { roomInWords, ageInWords } from './spaceWords.ts';

const GB = 1024 ** 3;
const file = (name: string, days: number) => ({
  file: `/lib/${name}`,
  name,
  isFilm: false,
  size: GB,
  madeAt: Date.now() - days * DAY,
});
const files = [file('a.jpg', 90), file('b.jpg', 40), file('c.jpg', 1)];
const show = (more: Partial<SpaceAsk> = {}) =>
  showCard(
    row('space', {
      kind: 'send-message',
      message: { type: 'space-card', space: { free: 4 * GB, files, ...more } },
    }),
  );

beforeEach(startAgain);

test('starts with what is older than a month, and moves what is chosen', async () => {
  show();
  expect(screen.getByRole('button', { name: 'Move 2 to the Trash, 2.0 GB' })).toBeTruthy();
  fireEvent.change(screen.getByRole('slider'), { target: { value: '3' } });
  expect(screen.getByText(/from this week, I would keep them/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Move 3 to the Trash, 3.0 GB' }));
  await vi.waitFor(() => expect(asked[0]?.input).toMatchObject({ count: 3 }));
});

test('nothing chosen means nothing goes', () => {
  show();
  fireEvent.change(screen.getByRole('slider'), { target: { value: '0' } });
  expect(screen.getByRole('button', { name: 'Nothing goes' })).toHaveProperty('disabled', true);
});

test('says afterwards that the Trash still has to be emptied', () => {
  show({ moved: { files: ['/lib/a.jpg'], size: GB } });
  expect(screen.getByRole('status').textContent).toBe('1 file is in the Trash. Empty it to free 1.0 GB.');
  expect(screen.queryByRole('slider')).toBeNull();
});

test('sizes and days in words', () => {
  expect([roomInWords(10), roomInWords(1.5 * GB)]).toEqual(['1 MB', '1.5 GB']);
  const now = new Date('2026-12-26T12:00').getTime();
  expect(ageInWords(now - DAY, now)).toBe('yesterday');
  expect(ageInWords(new Date('2026-09-02').getTime(), now)).toBe('September');
  expect(ageInWords(new Date('2025-09-02').getTime(), now)).toBe('September 2025');
});
