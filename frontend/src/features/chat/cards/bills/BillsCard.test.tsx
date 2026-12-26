import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import type { Bill } from '@shared/foundMail.ts';
import { row } from '../../testing.ts';
import { asked, showCard, startAgain, tools } from '../testing.tsx';
import { dueWords, nextDue, sumsOf } from './billWords.ts';

const NOW = new Date('2026-12-26T09:00:00').getTime();
const bill = (sender: string, amount: number, more: Partial<Bill> = {}): Bill => ({
  sender,
  address: '',
  what: `Invoice of ${sender}`,
  amount,
  currency: 'CHF',
  ...more,
});
let card = 0;
const show = (list: Bill[]) =>
  showCard(
    row(`bills${++card}`, {
      kind: 'send-message',
      timestampMs: 1,
      message: { type: 'bills-card', bills: { title: 'Bills in December', list } },
    }),
  );
const missing = { count: 0 };

beforeEach(() => {
  startAgain();
  missing.count = 0;
  const answerRest = globalThis.fetch;
  vi.stubGlobal('fetch', async (address: string, request: RequestInit) => {
    if (!address.endsWith('/files-save')) return answerRest(address, request);
    const input = JSON.parse(String(request.body)) as Record<string, unknown>;
    asked.push({ action: 'files-save', input });
    return Response.json({ saved: ['/Downloads/a.pdf'], missing: missing.count });
  });
});

test('says when to pay in plain words', () => {
  const words = (due: string, isNext = false) => dueWords(due, NOW, isNext);
  expect(words('2026-12-26')).toBe('Pay today');
  expect(words('2026-12-27')).toBe('Pay tomorrow');
  expect(words('2026-12-30', true)).toBe('Pay in 4 days');
  expect(words('2026-12-30')).toBe('Pay by 30 Dec');
  expect(words('2026-12-02')).toBe('Was due 2 Dec');
  expect(words('2027-11-30')).toBe('Pay by 30 Nov 2027');
  expect(dueWords(undefined, NOW, false)).toBe('');
});

test('the next bill is the first that is not over', () => {
  const list = [bill('a', 1, { due: '2026-12-02' }), bill('b', 1), bill('c', 1, { due: '2027-01-02' })];
  expect(nextDue(list, NOW)).toBe('2027-01-02');
});

test('currencies are never added together', () => {
  expect(sumsOf([bill('a', 10), bill('b', 5, { currency: 'EUR' }), bill('c', 2.5)])).toEqual([
    { currency: 'CHF', amount: 12.5 },
    { currency: 'EUR', amount: 5 },
  ]);
  show([bill('Hug', 1284.5), bill('Jo', 5, { currency: 'EUR' })]);
  expect(screen.getByText('and EUR 5.00')).toBeTruthy();
});

test('saves only the bills that have a file, and says so', async () => {
  show([bill('Hug', 1, { file: '/a.pdf' }), bill('Jo', 2, { file: '/b.pdf' }), bill('No file', 3)]);
  fireEvent.click(screen.getByRole('button', { name: 'Save Invoice of Hug' }));
  await screen.findByRole('button', { name: 'Invoice of Hug is in Downloads' });
  fireEvent.click(screen.getByRole('button', { name: 'Save both' }));
  expect((await screen.findByRole('status')).textContent).toBe('Both are in Downloads');
  expect(asked.map(({ input }) => input)).toEqual([{ places: ['/a.pdf'] }, { places: ['/b.pdf'] }]);
});

test('a file that is gone is told and gets no tick', async () => {
  missing.count = 1;
  show([bill('Hug', 1, { file: '/a.pdf' })]);
  fireEvent.click(screen.getByRole('button', { name: 'Save it' }));
  await waitFor(() => expect(tools.note).toHaveBeenCalled());
  expect(screen.queryByRole('status')).toBeNull();
});

test('forwards once, and marks an amount nobody could find', async () => {
  show([bill('Hug', 1, { isUnproven: true })]);
  expect(screen.getByText('check the amount')).toBeTruthy();
  const forward = screen.getByRole('button', { name: 'Forward it to my accountant' });
  fireEvent.click(forward);
  fireEvent.click(forward);
  await waitFor(() => expect(asked).toHaveLength(1));
  expect(asked[0]).toMatchObject({ action: 'bills-forward', input: { agentId: 'nova', id: `bills${card}` } });
});

test('pointing at a bill shows its own amount', async () => {
  show([bill('Hug', 100), bill('Jo', 50)]);
  fireEvent.pointerEnter(screen.getAllByRole('listitem')[1] ?? document.body);
  expect(screen.getAllByText('Jo')).toHaveLength(2);
  await waitFor(() => expect(screen.getAllByText('50.00').length).toBeGreaterThan(1));
});

test('an old card does not play its entrance again', () => {
  show([bill('Hug', 100)]);
  expect(document.querySelector('[data-new]')).toBeNull();
});
