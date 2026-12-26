import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { MeetingsHome, TodayMeeting } from '@shared/meetings.ts';
import { showWithQueries, standInForBrok, type Sent } from '@/testing/access.tsx';
import { MeetingsPage } from '../MeetingsPage.tsx';
import { ATTACK, HOME, LIVE, standInKeeper } from '../testing.tsx';

const HOUR = 3600_000;
const PRINTER: TodayMeeting = {
  key: 'printer',
  title: 'Call with the printer',
  start: Date.now() + HOUR,
  end: Date.now() + 2 * HOUR,
  who: ['Mara', ATTACK],
  hasLink: true,
  seat: 'me',
  say: '',
  state: '',
  why: '',
};
const VISIT = { key: 'printer', title: 'Call', state: 'in', mayAnswer: true } as const;
let sent: Sent[];
let home: MeetingsHome;
const bodyOf = (action: string) => sent.findLast(one => one.action === action)?.body;
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

function show(today: TodayMeeting[], part: Partial<MeetingsHome> = {}, live = {}) {
  home = { ...HOME, today, ...part };
  const { keeper, news } = standInKeeper(null);
  const calls = { chooseBot: vi.fn(), onHome: vi.fn(), onOpenBot: vi.fn(), onOpenSettings: vi.fn() };
  const bots = [{ id: 'brok', name: 'Brok', color: '', shape: '' }];
  const onNotice = vi.fn();
  showWithQueries(<MeetingsPage bots={bots} mainBot="brok" keeper={keeper} onNotice={onNotice} {...calls} />);
  return { goLive: () => act(() => news({ ...LIVE, host: 'visit', visit: VISIT, ...live })), keeper };
}

beforeEach(() => {
  sent = [];
  standInForBrok(one => {
    sent.push(one);
    if (one.action === 'meet-home') return home;
    if (one.action === 'meet-seat') {
      const today = home.today.map(meeting => ({ ...meeting, ...one.body }) as TodayMeeting);
      return { today };
    }
    return { ok: true };
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('Brok takes a seat, and is told what to say', async () => {
  show([PRINTER]);
  await screen.findByText('Your notes are up to you');
  press('Brok for me');
  await screen.findByText('Brok goes, you get the notes');
  expect(bodyOf('meet-seat')).toEqual({ key: 'printer', seat: 'away' });
  const field = screen.getByLabelText(/What should I say for you at/);
  fireEvent.change(field, { target: { value: ' We are on time ' } });
  fireEvent.blur(field);
  await screen.findByText(/^Noted/);
  expect(bodyOf('meet-seat')).toEqual({ key: 'printer', seat: 'away', say: 'We are on time' });
  expect(document.querySelector('[onerror]')).toBeNull();
});

test('without a call link nobody can be sent', async () => {
  show([{ ...PRINTER, hasLink: false }]);
  await screen.findByText(/No call link in your calendar/);
  expect(screen.queryByRole('group', { name: /Who goes to/ })).toBeNull();
});

test('a failed way in says why and can be tried again', async () => {
  const why = 'The host did not let Brok in';
  show([{ ...PRINTER, start: Date.now() - 1000, seat: 'listen', state: 'left', why }]);
  await screen.findByText(why);
  press('Try again');
  await waitFor(() => expect(bodyOf('meet-go-again')).toEqual({ key: 'printer' }));
});

test('a pasted link sends Brok at once', async () => {
  show([]);
  fireEvent.change(await screen.findByLabelText('Send Brok into a call now'), {
    target: { value: 'https://meet.google.com/abc-defg-hij' },
  });
  press('Send Brok');
  await waitFor(() => expect(bodyOf('meet-go')).toEqual({ link: 'https://meet.google.com/abc-defg-hij' }));
});

test('in the call Brok can be told to only listen, or be sent out', async () => {
  const { goLive, keeper } = show([PRINTER]);
  await screen.findByText('Meetings today');
  goLive();
  const group = await screen.findByRole('group', { name: 'What Brok may do in the call' });
  expect(screen.queryByText('Your microphone')).toBeNull();
  fireEvent.click(within(group).getByRole('button', { name: 'Brok only listens' }));
  await screen.findByText('Listening only');
  expect(keeper.read().live?.visit?.mayAnswer).toBe(false);
  expect(bodyOf('meet-may-answer')).toEqual({ isOn: false });
  press('Send Brok out');
  await waitFor(() => expect(sent.at(-1)?.action).toBe('meet-send-out'));
});
