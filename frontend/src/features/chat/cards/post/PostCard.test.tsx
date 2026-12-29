import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { PostCard, PostItem } from '@shared/postCard.ts';
import { row } from '../../testing.ts';
import { actionsAsked, aroundWith, asked, refusals, showCard, startAgain, tools } from '../testing.tsx';

vi.mock('@/lib/pickFiles.ts', () => ({ pickFiles: async () => [new File(['a'], 'clip.mp4')] }));

const HOUR = 3_600_000;
const mayPost = aroundWith({ mayPost: true, postName: 'sam_x' });
const opened = vi.fn();
let card = 0;

const post = (name: string, changes: Partial<PostItem> = {}, texts = ['Hello there']): PostItem => ({
  id: `${name}${card}`,
  to: null,
  posts: texts.map((text, place) => ({ id: `${name}${card}-${place}`, text, clip: '' })),
  clips: [],
  status: 'edit',
  rev: 0,
  ...changes,
});
const postRow = (items: PostItem[], changes: Partial<PostCard> = {}) =>
  row(`x${card}`, {
    kind: 'send-message',
    timestampMs: 1,
    message: { type: 'x-card', x: { id: `x${card}`, title: '', items, ...changes } },
  });
const answered = (at: number) => ({
  url: 'https://x.com/ana/status/1',
  handle: 'ana',
  name: 'Ana',
  text: 'What do you use?',
  at,
  views: 1200,
  replies: 1,
});
const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>('button', { name });
const press = (name: string | RegExp) => fireEvent.click(button(name));
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const valueOf = (label: string) => screen.getByLabelText<HTMLTextAreaElement>(label).value;

beforeEach(() => {
  startAgain();
  card++;
  vi.stubGlobal('open', opened);
});
afterEach(() => vi.useRealTimers());

test('a Bot that may not post yet has no way to post', async () => {
  showCard(postRow([post('a')]));
  expect(screen.queryByRole('button', { name: /^Post/ })).toBeNull();
  press('Not now');
  expect(screen.queryByRole('button', { name: 'Not now' })).toBeNull();
  expect(asked).toEqual([]);
  press('Turn on');
  await waitFor(() => expect(tools.changePosting).toHaveBeenCalledWith('nova', { xOn: true }));
  expect(asked).toEqual([{ action: 'x-on', input: { agentId: 'nova', on: true } }]);
});

test('two quick presses post once, with the words on the screen', async () => {
  showCard(postRow([post('a')]), mayPost);
  type('Your post', 'My own words');
  press('Post post');
  press('Post post');
  await waitFor(() => expect(button('Post post').disabled).toBe(false));
  expect(actionsAsked()).toEqual(['x-send']);
  expect(asked[0]?.input.posts).toEqual([{ id: `a${card}-0`, text: 'My own words' }]);
  expect(asked[0]?.input.at).toBeUndefined();
});

test('typing is saved after a rest, and news leaves it alone', async () => {
  vi.useFakeTimers();
  const { show } = showCard(postRow([post('a')]), mayPost);
  const box = screen.getByLabelText('Your post');
  type('Your post', 'Mine');
  show(postRow([post('a', { clips: [{ path: '/c.png', name: 'c.png' }] })]));
  expect(screen.getByLabelText('Your post')).toBe(box);
  expect(valueOf('Your post')).toBe('Mine');
  await act(() => vi.advanceTimersByTimeAsync(3000));
  expect(actionsAsked()).toEqual(['x-edit']);
  show(postRow([post('a', { rev: 1 }, ['Shorter'])]));
  expect(valueOf('Your post')).toBe('Shorter');
});

test('a post that is too long cannot go out', async () => {
  showCard(postRow([post('a')]), mayPost);
  type('Your post', 'a'.repeat(283));
  expect(screen.queryByRole('button', { name: 'Post post' })).toBeNull();
  expect(screen.getByText('3 characters too many')).toBeTruthy();
  press('Shorten it');
  expect(button('Shortening').disabled).toBe(true);
  await waitFor(() => expect(button('Shorten it').disabled).toBe(false));
  press('I have Premium');
  await waitFor(() => expect(tools.changePosting).toHaveBeenCalledWith('nova', { xLong: true }));
});

test('the last chance to stop has only Undo', async () => {
  showCard(postRow([post('a', { status: 'wait', at: Date.now() + 9000, waitMs: 10_000 })]), mayPost);
  expect(screen.getAllByRole('button')).toHaveLength(1);
  press('Undo');
  await waitFor(() => expect(actionsAsked()).toEqual(['x-undo']));
});

test('a later time is sent along', async () => {
  showCard(postRow([post('a')]), mayPost);
  press('Post later');
  press('Pick a time');
  fireEvent.input(screen.getByLabelText('Day and time'), { target: { value: '2030-03-04T10:15' } });
  press(/^Post Mon.* at 10:15$/);
  await waitFor(() => expect(asked[0]?.input.at).toBe(new Date('2030-03-04T10:15').getTime()));
});

test.each<[string, Partial<PostItem>, string]>([
  ['later', { status: 'later', at: 1 }, 'Change it'],
  ['posting', { status: 'posting' }, ''],
  ['posted', { status: 'posted', url: 'https://x.com/a/status/1' }, 'Open on X'],
  ['skipped', { status: 'skipped' }, ''],
  ['stopped halfway', { status: 'posted', fault: { why: 'part', text: 'One went out.' } }, 'Copy the words'],
])('a post that is %s has no button to post', (_, changes, other) => {
  showCard(postRow([post('a', changes)]), mayPost);
  expect(screen.queryByRole('button', { name: /^Post/ })).toBeNull();
  if (other) expect(button(other)).toBeTruthy();
  else expect(screen.queryByRole('button')).toBeNull();
});

test('a post that may be out only comes back after a press', async () => {
  showCard(postRow([post('a', { status: 'unsure' })]), mayPost);
  press('Check on X');
  expect(opened.mock.calls[0]?.[0]).toBe('https://x.com/sam_x/with_replies');
  expect(asked).toEqual([]);
  press('Post again');
  await waitFor(() => expect(actionsAsked()).toEqual(['x-undo']));
});

test('faults stand in the way of posting until they are answered', () => {
  showCard(postRow([post('a', { fault: { why: 'out', text: '' } })]), mayPost);
  expect(screen.queryByRole('button', { name: 'Post post' })).toBeNull();
  press('Open its computer');
  expect(tools.openComputer).toHaveBeenCalledOnce();
  press('I am signed in');
  expect(button('Post post')).toBeTruthy();
});

test('an old post asks once more before a reply', async () => {
  showCard(postRow([post('a', { to: answered(Date.now() - 50 * HOUR) })]), mayPost);
  expect(screen.queryByRole('button', { name: 'Post reply' })).toBeNull();
  press('Post anyway');
  await waitFor(() => expect(actionsAsked()).toEqual(['x-anyway']));
});

test('a list opens one at a time, and skipping opens the next', async () => {
  showCard(postRow([post('a', {}, ['First']), post('b', {}, ['Second'])]), mayPost);
  const [first, second] = [button(/^SFirst|^First/), button(/^SSecond|^Second/)];
  expect([first, second].map(line => line.ariaExpanded ?? line.getAttribute('aria-expanded'))).toEqual([
    'true',
    'false',
  ]);
  press('Skip');
  await waitFor(() => expect(second.getAttribute('aria-expanded')).toBe('true'));
  expect(asked[0]).toMatchObject({ action: 'x-skip', input: { item: `a${card}` } });
});

test('posting all asks once and names no single post', async () => {
  showCard(postRow([post('a'), post('b')]), mayPost);
  press('Post all two');
  press('Post all two');
  await waitFor(() => expect(button('Post all two').disabled).toBe(false));
  expect(asked).toEqual([{ action: 'x-all', input: { agentId: 'nova', id: `x${card}`, path: '' } }]);
});

test('clips are chosen, removed and added', async () => {
  const clips = [
    { path: '/one.mp4', name: 'one.mp4' },
    { path: '/two.png', name: 'two.png' },
  ];
  const item = post('a', { clips });
  if (item.posts[0]) item.posts[0].clip = '/one.mp4';
  showCard(postRow([item]), mayPost);
  press('Play the clip');
  expect(document.querySelector('video')?.getAttribute('src')).toBe('/brok/app/file?path=%2Fone.mp4');
  press('Try another clip');
  const choices = within(screen.getByRole('group', { name: 'Clips to choose from' }));
  fireEvent.click(choices.getByRole('button', { name: 'two.png' }));
  await waitFor(() => expect(asked[0]).toMatchObject({ action: 'x-clip', input: { path: '/two.png' } }));
  press('Remove the clip');
  await waitFor(() => expect(asked[1]).toMatchObject({ action: 'x-clip', input: { path: '' } }));
  press('Choose a file from this computer');
  await waitFor(() => expect(asked.at(-1)).toMatchObject({ action: 'x-file', input: { name: 'clip.mp4' } }));
});

test('a clip can be taken off the list without choosing it', async () => {
  const clips = [
    { path: '/one.mp4', name: 'one' },
    { path: '/two.mp4', name: 'two' },
  ];
  showCard(postRow([post('a', { clips })]), mayPost);
  press('Add a picture or clip');
  press('Remove two');
  await waitFor(() => expect(asked).toHaveLength(1));
  expect(asked[0]).toMatchObject({ action: 'x-drop-clip', input: { path: '/two.mp4' } });
});

test('a refusal is told and nothing else happens', async () => {
  refusals.set('x-send', 'This post can no longer be changed.');
  showCard(postRow([post('a')]), mayPost);
  press('Post post');
  await waitFor(() => expect(tools.note).toHaveBeenCalledWith('This post can no longer be changed.'));
  expect(asked).toHaveLength(1);
});

test('words and links from outside never become code', () => {
  const attack = '<img src=x onerror=alert(1)>';
  const to = { ...answered(Date.now()), url: 'javascript:alert(1)', name: attack, text: attack };
  const { container } = showCard(postRow([post('a', { to }, [attack])], { title: attack }), mayPost);
  expect(container.querySelector('img[src=x], [onerror], a')).toBeNull();
  press('Show the post');
  expect(opened).not.toHaveBeenCalled();
});

test('a time that has passed never posts at once', async () => {
  showCard(postRow([post('a')]), mayPost);
  press('Post later');
  press('Pick a time');
  fireEvent.input(screen.getByLabelText('Day and time'), { target: { value: '2020-03-04T10:15' } });
  press(/^Post .*at 10:15/);
  await waitFor(() => expect(tools.note).toHaveBeenCalledWith('That time has passed. Choose another one.'));
  expect(actionsAsked()).toEqual([]);
});

test('Post all saves the words typed a moment ago first', async () => {
  showCard(postRow([post('a'), post('b')]), mayPost);
  type('Your post', 'The last word');
  press(/^Post all/);
  await waitFor(() => expect(actionsAsked()).toEqual(['x-edit', 'x-all']));
});
