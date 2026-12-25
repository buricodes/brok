import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Day, Summary } from '@shared/day.ts';
import { showWithQueries, standInForBrok, type Sent } from '@/testing/access.tsx';
import { DayPage } from './DayPage.tsx';
import type { View } from './useReport.ts';
import { today } from './words.ts';

const HOSTILE = '<img src=x onerror=alert(1)>';
const run = (start: number, end: number, app: string, cat: string) => ({ start, end, app, cat });

const makeDay = (): Day => ({
  date: today(),
  firstDay: '2026-01-01',
  now: 700,
  first: 540,
  last: 700,
  active: 160,
  away: 0,
  focus: 60,
  focusGoal: 240,
  switches: 3,
  byCat: { build: 100, watch: 60 },
  byApp: { Editor: 100, [HOSTILE]: 60 },
  onScreen: {},
  switchesByHour: Array.from({ length: 24 }, () => 0),
  blocks: [],
  longest: null,
  pairs: [],
  meetings: [],
  videos: [],
  segments: [run(540, 640, 'Editor', 'build'), run(640, 700, HOSTILE, 'watch')],
  lanes: [],
  apps: { Editor: { cat: 'build' }, [HOSTILE]: { cat: 'watch' } },
  usual: null,
  settings: {
    paused: null,
    never: ['Bank'],
    goal: 240,
    nudgeAfter: 50,
    nudgesOff: false,
    nudgeOnly: [],
    switchNudgeOff: false,
    calendar: false,
    calendarError: '',
    videoTitles: false,
  },
});

let day: Day;
let summary: Summary;
let sent: Sent[];

function answerTo({ action, body }: Sent) {
  sent.push({ action, body });
  if (action === '/brok/day') return { ...day, date: body.day };
  if (action === '/brok/day/summary') return { ...summary, date: body.day };
  if (action === '/brok/notch') return { main: 'brok' };
  return { ok: true };
}
const sentTo = (address: string) => sent.filter(({ action }) => action === address).map(({ body }) => body);

beforeEach(() => {
  day = makeDay();
  summary = {
    date: today(),
    headline: `A calm day ${HOSTILE}`,
    wins: [],
    ideas: [{ id: 'mail', title: 'Batch your mail', body: 'Twice a day', kind: 'batch', state: 'new' }],
  };
  sent = [];
  standInForBrok(answerTo);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

async function show(view?: View) {
  const onOpenChat = vi.fn();
  showWithQueries(<DayPage view={view} onOpenChat={onOpenChat} />);
  await screen.findByText('Batch your mail');
  await waitFor(() => expect(sentTo('/brok/notch')).toHaveLength(1));
  return onOpenChat;
}
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

test('Opening asks once for the day and once for its summary', async () => {
  await show();
  expect(sentTo('/brok/day')).toEqual([{ day: today() }]);
  expect(sentTo('/brok/day/summary')).toEqual([{ day: today(), fresh: false }]);
  expect(sent).toHaveLength(3);
});

test('Names and words from the day stay plain text', async () => {
  await show();
  expect(screen.getAllByText(HOSTILE).length).toBeGreaterThan(0);
  expect(document.querySelector('img[src="x"], [onerror]')).toBeNull();
});

test('Forgetting a day asks twice and is sent once', async () => {
  await show();
  press('Forget this day');
  expect(sentTo('/brok/day/forget')).toEqual([]);
  press('Sure? Forget this day');
  await waitFor(() => expect(sentTo('/brok/day/forget')).toEqual([{ day: today() }]));
});

test('A question about forgetting goes away after four seconds', async () => {
  await show();
  vi.useFakeTimers();
  press('Forget this day');
  act(() => void vi.advanceTimersByTime(4100));
  press('Forget this day');
  expect(sentTo('/brok/day/forget')).toEqual([]);
});

test.each([
  ['Gentle nudges', { nudgesOff: true }],
  ['Switching nudge', { switchNudgeOff: true }],
  ['Meetings from your calendar', { calendar: true }],
  ['Remember what you watched', { videoTitles: true }],
])('%s sends one change', async (name, change) => {
  await show();
  fireEvent.click(screen.getByRole('switch', { name }));
  await waitFor(() => expect(sentTo('/brok/day/settings')).toEqual([change]));
});

test('An idea is answered once and only the summary is asked again', async () => {
  await show();
  press('Try it tomorrow');
  await waitFor(() => expect(sentTo('/brok/day/summary')).toHaveLength(2));
  expect(sentTo('/brok/day/idea')).toEqual([{ id: 'mail', action: 'try' }]);
  expect(sentTo('/brok/day')).toHaveLength(1);
});

test('What is never tracked can be added and taken off', async () => {
  await show();
  const field = screen.getByPlaceholderText('Add an app or site');
  fireEvent.submit(field);
  expect(sentTo('/brok/day/never')).toEqual([]);
  fireEvent.change(field, { target: { value: ' Diary ' } });
  fireEvent.submit(field);
  await waitFor(() => expect(sentTo('/brok/day/never')).toEqual([{ apps: ['Bank', 'Diary'] }]));
  press('Track Bank again');
  await waitFor(() => expect(sentTo('/brok/day/never')).toHaveLength(2));
  expect(sentTo('/brok/day/never')[1]).toEqual({ apps: [] });
});

test('Talking it through writes to the main Bot and opens its chat', async () => {
  const onOpenChat = await show();
  press('Talk it through');
  await waitFor(() => expect(onOpenChat).toHaveBeenCalledWith('brok'));
  expect(sent.filter(({ action }) => action.startsWith('/rpc/'))).toHaveLength(1);
});

test('Today is asked again each minute, but not while a question is open', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  await show();
  await act(() => vi.advanceTimersByTimeAsync(60_000));
  expect(sentTo('/brok/day')).toHaveLength(2);
  await act(() => vi.advanceTimersByTimeAsync(58_000));
  press('Forget this day');
  await act(() => vi.advanceTimersByTimeAsync(3000));
  expect(sentTo('/brok/day')).toHaveLength(2);
  expect(sentTo('/brok/notch')).toHaveLength(1);
});
