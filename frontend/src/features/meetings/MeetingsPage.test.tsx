import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { LiveMeeting, Meeting } from '@shared/meetings.ts';
import { showWithQueries, standInForBrok, type Sent } from '@/testing/access.tsx';
import { MeetingsPage } from './MeetingsPage.tsx';
import { ATTACK, HOME, LIVE, MEETING, standInKeeper } from './testing.tsx';

let sent: Sent[];
let meeting: Meeting;
let answers: Record<string, unknown>;

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = (name: string | RegExp) => fireEvent.click(button(name));
const actions = () => sent.map(({ action }) => action);
const bodyOf = (action: string) => sent.findLast(one => one.action === action)?.body;

function show({ item, live }: { item?: string; live?: LiveMeeting } = {}) {
  const { keeper, news } = standInKeeper(live);
  const calls = {
    chooseBot: vi.fn(),
    onHome: vi.fn(),
    onOpenBot: vi.fn(),
    onOpenSettings: vi.fn(),
    onNotice: vi.fn(),
  };
  showWithQueries(
    <MeetingsPage
      item={item}
      bots={[{ id: 'nova', name: 'Nova', color: '', shape: '' }]}
      mainBot="nova"
      keeper={keeper}
      {...calls}
    />,
  );
  return { ...calls, keeper, news: (next: LiveMeeting | null) => act(() => news(next)) };
}

beforeEach(() => {
  sent = [];
  meeting = MEETING;
  answers = {};
  localStorage.clear();
  standInForBrok(one => {
    sent.push(one);
    if (one.action in answers) return answers[one.action];
    if (one.action === 'meet-home') return HOME;
    if (one.action === 'meet-get') return meeting;
    return { ok: true };
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('names, notes and transcripts are only ever text', async () => {
  answers['meet-ask'] = {
    answer: `Say ${ATTACK}`,
    refs: [{ id: 'tea', title: ATTACK, when: ATTACK, at: 2 }],
  };
  show();
  fireEvent.change(await screen.findByLabelText('Ask across all your meetings'), {
    target: { value: 'tea' },
  });
  press('Ask');
  await screen.findByText(`${ATTACK}, ${ATTACK}, 0:02`);
  expect(document.querySelector('img')).toBeNull();
  press(/^Tea/);
  await screen.findByText(`Added ${ATTACK}`);
  screen.getByText(`Hello ${ATTACK}`);
  screen.getByRole('button', { name: ATTACK });
  expect(document.querySelector('img, [onerror]')).toBeNull();
});

test('nothing that was said is kept in the browser or logged', async () => {
  const log = vi.spyOn(console, 'log');
  show({ item: 'tea' });
  await screen.findByText(`Hello ${ATTACK}`);
  expect(localStorage).toHaveLength(0);
  expect(log).not.toHaveBeenCalled();
});

test('a meeting is deleted only after a second press', async () => {
  const { onNotice } = show({ item: 'tea' });
  await screen.findByText('my note');
  press('Delete meeting');
  expect(actions()).not.toContain('meet-delete');
  press('Delete recording');
  expect(button('Delete meeting')).toBeTruthy();
  press('Delete meeting');
  press('Delete notes, words and recording');
  await waitFor(() => expect(onNotice).toHaveBeenCalledWith('Meeting deleted'));
  expect(actions()).toContain('meet-delete');
  expect(actions()).not.toContain('meet-drop-audio');
});

test('the recording is deleted only after a second press', async () => {
  show({ item: 'tea' });
  await screen.findByText('my note');
  press('Delete recording');
  expect(actions()).not.toContain('meet-drop-audio');
  press('Delete the recording');
  await waitFor(() => expect(screen.queryByRole('button', { name: /recording/ })).toBeNull());
  expect(bodyOf('meet-drop-audio')).toEqual({ id: 'tea' });
});

test('gives a promise to a Bot, and says why when it is refused', async () => {
  answers['meet-give'] = { error: 'Not now' };
  const { onNotice } = show();
  await screen.findByText('Promised in meetings');
  press('Give to Nova');
  await waitFor(() => expect(onNotice).toHaveBeenCalledWith('Not now'));
  expect(bodyOf('meet-give')).toEqual({ id: 'tea', todo: 't0' });
});

test('starts a meeting, saves the typed notes and stops', async () => {
  answers['meet-start'] = { id: 'now', live: LIVE };
  answers['meet-stop'] = { ...MEETING, id: 'now', state: 'writing', notes: null };
  const { keeper } = show();
  await screen.findByRole('button', { name: 'Start notes' });
  press('Start notes');
  fireEvent.change(await screen.findByRole('textbox', { name: 'Your notes' }), {
    target: { value: 'my note' },
  });
  press('Stop and write notes');
  await screen.findByText(/Brok is adding the rest/);
  expect(keeper.end).toHaveBeenCalledOnce();
  expect(actions().slice(-2)).toEqual(['meet-set', 'meet-stop']);
  expect(bodyOf('meet-set')).toEqual({ pad: 'my note' });
});

test('pauses, and a blocked microphone leads to Settings', async () => {
  const { keeper, news, onOpenSettings } = show({ live: LIVE });
  press('Pause');
  expect(keeper.read().live?.paused).toBe(true);
  expect(bodyOf('meet-set')).toEqual({ paused: true });
  news({ ...LIVE, hears: { mic: false, call: null } });
  screen.getByText(/Brok cannot hear anything/);
  press('Microphone is blocked');
  expect(onOpenSettings).toHaveBeenCalledWith('mac');
});

test('shows the notes when a meeting ends somewhere else, and again once they are written', async () => {
  meeting = { ...MEETING, id: 'now', state: 'writing', notes: null };
  const { news } = show({ live: LIVE });
  news(null);
  await screen.findByText(/Brok is adding the rest/);
  meeting = { ...MEETING, id: 'now' };
  news(null);
  await screen.findByText(`Added ${ATTACK}`);
});

test('a meeting that begins opens by itself', async () => {
  const { news } = show();
  await screen.findByText('Earlier');
  news({ ...LIVE, title: 'Call' });
  expect(screen.getByLabelText<HTMLInputElement>('Name this meeting').value).toBe('Call');
});

test('a draft that was closed comes back without writing it again', async () => {
  answers['meet-draft'] = { mail: { to: '', subject: 'Plan', body: 'Hi' } };
  show({ item: 'tea' });
  await screen.findByText('my note');
  press('Draft a follow up');
  fireEvent.change(await screen.findByLabelText('Subject'), { target: { value: 'New plan' } });
  press('Close');
  await waitFor(() => expect(screen.queryByLabelText('Subject')).toBeNull());
  press('Draft a follow up');
  expect(screen.getByLabelText<HTMLInputElement>('Subject').value).toBe('New plan');
  expect(actions().filter(action => action === 'meet-draft')).toHaveLength(1);
});

test('names a speaker, and Escape leaves the name alone', async () => {
  answers['meet-person'] = {
    ...MEETING,
    people: { c1: 'Ana' },
    lines: [{ ...MEETING.lines[0], who: 'Ana' }],
  };
  show({ item: 'tea' });
  await screen.findByText('my note');
  press(ATTACK);
  fireEvent.keyDown(screen.getByLabelText('Who is this?'), { key: 'Escape' });
  press(ATTACK);
  const field = screen.getByLabelText('Who is this?');
  fireEvent.focus(field);
  fireEvent.change(field, { target: { value: 'Ana' } });
  fireEvent.blur(field);
  await screen.findByRole('button', { name: 'Ana' });
  expect(actions().filter(action => action === 'meet-person')).toHaveLength(1);
  expect(bodyOf('meet-person')).toEqual({ id: 'tea', key: 'c1', name: 'Ana' });
});

test('says why when the meetings cannot be read', async () => {
  answers['meet-home'] = { error: 'Brok did not answer' };
  const { onNotice } = show();
  await waitFor(() => expect(onNotice).toHaveBeenCalledWith('Brok did not answer'));
  screen.getByText('Getting your meetings');
});
