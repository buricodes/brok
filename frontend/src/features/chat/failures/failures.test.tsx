import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import type { RowBody } from '@shared/chat.ts';
import type { UsageLimit } from '@shared/simpleCards.ts';
import { NO_TOOLS } from '../chatTools.ts';
import { row } from '../testing.ts';
import { answerWith, asksFor, newsArrives, showChat, startChat, toldUser } from '../testingScreen.tsx';
import { explain } from './explain.ts';
import { clockWords, limitWords, spanWords } from './limitWords.ts';
import { rawDetails } from './rawDetails.ts';

const HOUR = 3_600_000;
const request = row('u', { role: 'user', content: 'Do it' });
const failure = (id: string, text: string, more: Partial<RowBody> = {}) =>
  row(id, { kind: 'notice', text: `The Bot hit an error: ${text}`, timestampMs: 1, ...more });
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });

beforeEach(startChat);

test('trying again is sent once, says so, and can be pressed again after a refusal', async () => {
  answerWith({ error: 'It is already working' });
  showChat([request, failure('a', '529: overloaded')]);
  fireEvent.click(button('Try again'));
  expect(button('Trying again…').disabled).toBe(true);
  fireEvent.click(button('Trying again…'));
  await waitFor(() => expect(toldUser).toHaveBeenCalledWith('It is already working'));
  expect(asksFor('retry')).toEqual([{ agentId: 'nova' }]);
  expect(button('Try again').disabled).toBe(false);
});

test('only the newest failure is full size, and none while the Bot works', async () => {
  const rows = [request, failure('a', 'fetch failed'), failure('b', '429: slow')];
  showChat(rows);
  expect(screen.getAllByRole('button', { name: 'Try again' })).toHaveLength(1);
  await newsArrives(rows, { isLive: true });
  expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  expect(screen.getAllByRole('button', { name: 'Details' })).toHaveLength(2);
});

test('there is nothing to try again when the user asked for nothing', () => {
  showChat([
    row('u', { role: 'user', fromAgent: { id: 'brok', name: 'Brok' }, content: 'x' }),
    failure('a', '429: slow'),
  ]);
  expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
});

test('a new conversation is left to the window, which asks first', () => {
  const startFresh = vi.fn();
  showChat([request, failure('a', 'prompt is too long')], { tools: { ...NO_TOOLS, startFresh } });
  fireEvent.click(button('New conversation'));
  expect(startFresh).toHaveBeenCalledOnce();
  expect(asksFor('fresh')).toEqual([]);
  expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
});

test('raw details stay plain words', () => {
  const attack = '<img src=x onerror=alert(1)>';
  showChat([request, failure('a', `401: ${JSON.stringify({ error: { message: attack } })}`)]);
  fireEvent.click(button('Details'));
  expect(button('Details').getAttribute('aria-expanded')).toBe('true');
  expect(screen.getByText(attack)).toBeTruthy();
  expect(document.querySelector('[onerror]')).toBeNull();
});

const limited = (limit: Partial<UsageLimit>) =>
  row('lim', {
    kind: 'notice',
    text: 'Out of Claude usage on this account: x',
    timestampMs: Date.now(),
    limit: { resetAt: Date.now() + 2 * HOUR, key: true, ...limit } as UsageLimit,
  });

test('a used up plan offers to send later or with a key, and nothing goes out by itself', async () => {
  showChat([request, limited({})]);
  expect(asksFor('limit-send')).toEqual([]);
  const key = button('Send now with your key');
  fireEvent.click(key);
  fireEvent.click(key);
  await waitFor(() => expect(asksFor('limit-send')).toEqual([{ agentId: 'nova', rowId: 'lim', how: 'key' }]));
  fireEvent.click(screen.getByRole('button', { name: /^Send it at/ }));
  expect(asksFor('limit-send')[1]).toMatchObject({ how: 'later' });
  await newsArrives([request, limited({ later: true })]);
  fireEvent.click(button('Do not send it'));
  expect(asksFor('limit-send')[2]).toMatchObject({ how: 'cancel' });
});

test('the offer goes once the chat has moved on, and an expired limit is a normal failure', () => {
  const { unmount } = showChat([request, limited({}), row('z', { content: 'Done' })]);
  expect(screen.queryByRole('button', { name: /^Send it at/ })).toBeNull();
  unmount();
  showChat([request, limited({ resetAt: 5 })]);
  expect(screen.getByText('Out of Claude usage')).toBeTruthy();
});

test('errors, raw details and times are put into plain words', () => {
  expect(explain('credit balance is too low', 'Nova')).toMatchObject({ wayOut: 'brain', canRetry: true });
  expect(explain('odd', 'Nova').title).toBe("Nova couldn't finish this");
  expect(rawDetails('The Bot hit an error: 529: {"message":"Over\\"loaded","request_id":"req_1"')).toEqual([
    ['What it said', 'Over"loaded'],
    ['Code', '529'],
    ['Request', 'req_1'],
  ]);
  expect([spanWords(1), spanWords(HOUR), spanWords(25 * HOUR + 60_000)]).toEqual([
    '1 minute',
    '1 hour',
    '1 day and 1 hour',
  ]);
  const noon = new Date(2026, 5, 1, 12).getTime();
  expect(clockWords(noon + 24 * HOUR, noon)).toBe('12:00 tomorrow');
  expect(limitWords({ resetAt: noon, key: false, sentAt: noon, byKey: true }, 'Nova', noon).title).toBe(
    'Sent with your key',
  );
});
