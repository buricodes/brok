import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { TalkNote } from '@shared/talks.ts';
import { row } from '../../testing.ts';
import { aroundWith, asked, showCard, startAgain } from '../testing.tsx';

const MORNING = new Date('2026-12-25T09:20:00').getTime();
const NOTE: TalkNote = {
  id: 'talk_one',
  startedAt: MORNING,
  endedAt: MORNING + 4 * 60_000,
  lines: [
    { who: 'you', text: 'White tulips please', at: 0 },
    { who: 'brok', text: 'White tulips it is', at: 3000 },
    { who: 'you', text: 'And a long table', at: 9000 },
  ],
  moments: [
    { line: 1, text: 'White tulips', more: 'From the market.', picture: 'tulips' },
    { line: 2, text: 'One long table' },
  ],
  jobs: [
    { id: 'a', title: 'Tables for fourteen', state: 'done', row: 'row9' },
    { id: 'b', title: 'Parking', state: 'working' },
    { id: 'c', title: 'Vases', state: 'failed' },
  ],
};
const showRow = vi.fn();
const around = { ...aroundWith(), tools: { ...aroundWith().tools, showRow } };
const cardOf = (talk: Partial<TalkNote> = {}, timestampMs = 1000) =>
  row('row1', {
    kind: 'send-message',
    timestampMs,
    message: { type: 'talk-card', talk: { ...NOTE, ...talk } },
  });
const shown = () => screen.getByRole('slider').getAttribute('aria-valuetext');

beforeEach(startAgain);
afterEach(() => vi.useRealTimers());

test('the note opens at the first thing that was settled', () => {
  showCard(cardOf(), around);
  expect(screen.getByText(/You talked for 4 minutes\. Every line is one word/)).toBeTruthy();
  expect(shown()).toBe('Brok: White tulips it is');
  fireEvent.click(screen.getByRole('button', { name: 'One long table' }));
  expect(shown()).toBe('You: And a long table');
});

test('a sentence plays word by word', () => {
  vi.useFakeTimers();
  showCard(cardOf(), around);
  fireEvent.click(screen.getByRole('button', { name: 'Play White tulips' }));
  const lit = () => document.querySelector('.bg-talk-word')?.textContent;
  expect(lit()).toBe('White');
  act(() => void vi.advanceTimersByTime(215));
  expect(lit()).toBe('tulips');
  act(() => void vi.advanceTimersByTime(215));
  act(() => void vi.advanceTimersByTime(215));
  act(() => void vi.advanceTimersByTime(900));
  expect(lit()).toBe('is');
});

test('the arrow keys go from sentence to sentence and stop at the ends', () => {
  showCard(cardOf(), around);
  const wave = screen.getByRole('slider');
  fireEvent.keyDown(wave, { key: 'ArrowRight' });
  fireEvent.keyDown(wave, { key: 'ArrowRight' });
  expect(shown()).toBe('You: And a long table');
});

test('what Brok looked up is one press away', () => {
  showCard(cardOf(), around);
  expect(screen.getByText('Looking it up now')).toBeTruthy();
  expect(screen.getByText('That did not work')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Read it' }));
  expect(showRow).toHaveBeenCalledWith('row9');
});

test('a question about an earlier talk shows the answer first', () => {
  showCard(cardOf({ answer: 'White tulips from the market.', opensAt: 0 }), around);
  expect(screen.getByText('White tulips from the market.')).toBeTruthy();
  expect(screen.getByText(/at 09:20, you talked for 4 minutes/)).toBeTruthy();
  expect(shown()).toBe('You: White tulips please');
});

test('a new note runs through the talk once, then plays what was settled', () => {
  vi.useFakeTimers();
  const wave = () => showCard(cardOf({}, Date.now()), around);
  wave();
  expect(shown()).toBe('You: White tulips please');
  for (let step = 0; step < 14; step++) act(() => void vi.advanceTimersByTime(30));
  expect(shown()).toBe('Brok: White tulips it is');
});

test('forgetting needs a second press', async () => {
  showCard(cardOf(), around);
  fireEvent.click(screen.getByRole('button', { name: 'Remove this talk' }));
  expect(asked).toEqual([]);
  fireEvent.click(screen.getByRole('button', { name: 'Click again to remove it. Your messages stay' }));
  await waitFor(() => expect(asked[0]).toMatchObject({ action: 'talk-forget', input: { id: 'row1' } }));
});
