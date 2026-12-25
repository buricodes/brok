import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Welcome } from '@shared/welcome.ts';
import { standInForBrok, type Sent } from '@/testing/access.tsx';
import { READY, setupItem, setupJob, showWelcome, suggested, welcomeWith } from './testing.tsx';

const HOSTILE = '<img src=x onerror=alert(1)>';
const SECRET = 'made-up-secret-key';
const ADDRESS = 'sam@example.com';
const KEPT = 'brok.welcome';

let sent: Sent[];
let now: Welcome;
let answers: Record<string, unknown>;

const press = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }));
const write = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const bodyOf = (action: string) => sent.find(one => one.action === action)?.body;
const keptPlace = () => localStorage.getItem(KEPT) ?? '';
const start = (welcome: Welcome, more = {}) => {
  now = welcome;
  return showWelcome(welcome, more);
};

beforeEach(() => {
  sent = [];
  answers = {};
  standInForBrok(({ action, body }) => {
    sent.push({ action, body });
    if (answers[action]) return answers[action];
    if (action === 'welcome') return now;
    if (action === 'welcome-notch') return { shown: false };
    if (action === 'helpers-suggest')
      return { bots: [suggested('Quill', { because: 'orders by email', purpose: HOSTILE })], ask: '' };
    if (action === 'helpers-keep') return { added: [{ id: 'Quill', agentId: 'bot_1' }] };
    if (action === 'helpers-start')
      return { bots: [{ id: 'Quill', agentId: 'bot_1', name: 'Quill', phase: 'mail', step: '' }] };
    return { ok: true };
  });
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

test('words about the week bring Bots, and hostile words stay words', async () => {
  const { onTeamChanged } = start(welcomeWith({ brain: READY }));
  write('What fills your week', 'I answer orders by email');
  await press('Meet it');
  await screen.findByRole('heading', { name: 'Quill could take that on.' });
  expect(bodyOf('helpers-suggest')).toEqual({
    text: 'I answer orders by email',
    picked: ['quill'],
    off: [],
    think: true,
  });
  expect(screen.getByText(HOSTILE)).toBeTruthy();
  expect(document.querySelector('img')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Add Quill' }));
  await screen.findByRole('heading', { name: 'What your team needs' });
  expect(onTeamChanged).toHaveBeenCalledOnce();
  await press('Skip');
  await screen.findByText('Waiting for your email');
});

test('nobody fits: the question comes back to the first screen', async () => {
  answers['helpers-suggest'] = { bots: [], ask: 'What came up too often?' };
  start(welcomeWith({ brain: READY }));
  write('What fills your week', 'something vague here');
  await press('Find someone');
  expect(await screen.findByText('What came up too often?')).toBeTruthy();
});

test('a typed key is sent once and never kept, and leaves with its step', async () => {
  start(welcomeWith(), { item: 'voice' });
  await press('I will do it');
  write('Deepgram key', SECRET);
  answers['welcome-save'] = { error: 'That key does not work.' };
  await press('Save');
  await screen.findByText('That key does not work.');
  expect(bodyOf('welcome-save')).toMatchObject({ item: 'voice', value: SECRET });
  expect(screen.getByLabelText('Deepgram key')).toHaveProperty('value', SECRET);
  expect(JSON.stringify(localStorage)).not.toContain(SECRET);
  await press(/^Your email/);
  await press(/^Ears and a voice/);
  await press('I will do it');
  expect(screen.getByLabelText('Deepgram key')).toHaveProperty('value', '');
});

test('neither the address nor the password of an email account is kept', async () => {
  start(welcomeWith(), { item: 'email' });
  await press('I will do it');
  write('App password', SECRET);
  await press('Save');
  await screen.findByText('Type your address first.');
  write('Email address', ADDRESS);
  await press('Save');
  await waitFor(() => expect(bodyOf('welcome-save')).toMatchObject({ value: SECRET, address: ADDRESS }));
  await waitFor(() => expect(screen.getByLabelText('App password')).toHaveProperty('value', ''));
  expect(keptPlace()).toContain('"item":"email"');
  expect(keptPlace()).not.toContain(SECRET);
  expect(keptPlace()).not.toContain(ADDRESS);
});

test('the kept place holds exactly what it always held', async () => {
  start(welcomeWith({ brain: READY }));
  write('What fills your week', 'meetings');
  await press('Skip');
  await screen.findByRole('heading', { name: 'Now ask for something.' });
  expect(JSON.parse(keptPlace())).toEqual({
    scr: 'first',
    t: 0,
    week: { text: 'meetings', picked: [], off: [], list: null, asked: '', on: {}, open: '', added: [] },
    item: 'voice',
    meet: false,
  });
});

test('a running step shows its progress and can be stopped', async () => {
  const job = setupJob({ at: 1, done: 42e6, total: 930e6 });
  start(welcomeWith({ brain: setupItem({ job }) }), { item: 'brain' });
  expect(await screen.findByText('42 MB of 930 MB')).toBeTruthy();
  await press('Stop');
  await waitFor(() => expect(bodyOf('welcome-stop')).toEqual({ item: 'brain' }));
});

test('running steps are looked at again, and not once the screen is gone', async () => {
  const { unmount } = start(welcomeWith({ brain: setupItem({ job: setupJob() }) }), { item: 'brain' });
  const looks = () => sent.filter(({ action }) => action === 'welcome').length;
  await waitFor(() => expect(looks()).toBeGreaterThan(1), { timeout: 2500 });
  unmount();
  const before = looks();
  await new Promise(resolve => setTimeout(resolve, 1100));
  expect(looks()).toBe(before);
});

test('Escape closes one item and starts the questions only when they were asked for', async () => {
  const { key, onGoHome, onLeaving, onInterview } = start(welcomeWith({ brain: READY }), { item: 'notes' });
  await screen.findByRole('button', { name: 'Let Brok get to know me' });
  const escape = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
  key(escape);
  await waitFor(() => expect(onGoHome).toHaveBeenCalledOnce());
  expect(escape.defaultPrevented).toBe(true);
  expect(onLeaving).toHaveBeenCalledOnce();
  expect(onInterview).not.toHaveBeenCalled();
  expect(keptPlace()).toBe('');
});

test('the first job goes to the main Bot, and a refusal is said', async () => {
  const { onSaid } = start(welcomeWith({ brain: READY }));
  await press('Skip');
  answers.send = { error: 'Not now.' };
  await press('Send to Brok');
  await waitFor(() => expect(onSaid).toHaveBeenCalledWith('Not now.'));
  answers.send = undefined;
  await press('Get to know me');
  await press('Send to Brok');
  await screen.findByRole('heading', { name: 'Brok is on it.' });
  expect(sent.findLast(one => one.action === 'send')?.body).toEqual({
    agentId: 'brok',
    text: 'Six questions',
  });
  expect(bodyOf('welcome-met')).toEqual({});
});

test('the tour opens each place and the notch only at its own stop', async () => {
  const { key, onShowPlace } = start(welcomeWith({ brain: READY }));
  localStorage.clear();
  await press('Skip');
  await press('Back');
  await press('Start with Brok');
  await press('Carry on without the rest');
  await screen.findByText('1 of 9', {}, { timeout: 3000 });
  expect(onShowPlace).toHaveBeenCalledWith(undefined);
  expect(bodyOf('welcome-notch')).toBeUndefined();
  key(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
  await screen.findByText('2 of 9');
  key(new KeyboardEvent('keydown', { key: 'Escape' }));
  await screen.findByRole('heading', { name: 'Now ask for something.' });
});
