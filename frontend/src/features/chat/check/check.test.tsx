import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, test } from 'vitest';
import type { Check, Wish } from '@shared/checks.ts';
import { answers, asked, aroundWith, refusals, startAgain, tools } from '../cards/testing.tsx';
import { ChatToolsProvider } from '../chatTools.ts';
import { OwnMessage } from '../messages/OwnMessage.tsx';
import { piecesOf, saidOf } from './checkWords.ts';

const WORDS = 'Add a big stage, add sound and make it work on a phone.';
const wish = (words: string, state: Wish['state'], picture?: string): Wish => ({
  words,
  look: words,
  state,
  saw: `${words} seen`,
  picture,
});
const check = (more: Partial<Check> = {}): Check => ({
  state: 'done',
  by: { id: 'quill', name: 'Quill' },
  wishes: [wish('a big stage', 'ok', '/a.jpg'), wish('sound', 'missing', '/b.jpg')],
  round: 1,
  ...more,
});

function show(given: Check, timestampMs = Date.now()) {
  const body = { kind: 'message', role: 'user', content: WORDS, timestampMs, check: given } as const;
  return render(
    <ChatToolsProvider value={tools}>
      <OwnMessage rowId="row1" body={body} around={aroundWith()} />
    </ChatToolsProvider>,
  );
}
const inputs = () => asked.map(({ action, input }) => [action, input]);

beforeEach(startAgain);

test('the words are split at what was asked, and nothing is lost when a phrase is not found', () => {
  const wishes = [wish('a big stage', 'ok'), wish('not in there', 'ok'), wish('sound', 'ok')];
  const pieces = piecesOf(WORDS, wishes);
  expect(pieces.map(({ text }) => text).join('')).toBe(WORDS);
  expect(pieces.filter(piece => piece.wish !== undefined).map(piece => piece.wish)).toEqual([0, 2]);
});

test('every state has its own words', () => {
  const titleOf = (more: Partial<Check>) => saidOf(check(more), 'Patch').title;
  expect(titleOf({ state: 'waiting' })).toBe('Patch’s work is about to be checked');
  expect(titleOf({ state: 'checking' })).toBe('Quill is trying out Patch’s work');
  expect(titleOf({ state: 'checking', by: { id: 'patch', name: 'Patch' } })).toBe(
    'Patch is trying it out once more',
  );
  expect(titleOf({ state: 'missing' })).toBe('One thing is missing');
  expect(titleOf({})).toBe('One thing is still missing');
  expect(titleOf({ wishes: [wish('sound', 'ok')] })).toBe('Everything you asked for is there');
  expect(titleOf({ wishes: [wish('sound', 'ok'), wish('stage', 'left')] })).toBe('The rest is there');
  expect(titleOf({ wishes: [wish('sound', 'unsure')] })).toBe('This could not be checked');
  expect(titleOf({ wishes: [wish('sound', 'unsure'), wish('stage', 'ok')] })).toBe(
    'Almost everything is there',
  );
  expect(saidOf(check({ state: 'stopped', why: 'Nobody was free.' }), 'Patch').note).toBe('Nobody was free.');
});

test('pointing at a phrase shows its picture, by keyboard too', () => {
  show(check());
  expect(screen.getByText('sound seen')).toBeTruthy();
  const stage = screen.getByRole('button', { name: 'a big stage: it is there' });
  fireEvent.focus(stage);
  expect(screen.getByText('a big stage seen')).toBeTruthy();
  fireEvent.blur(stage);
  fireEvent.click(screen.getByRole('button', { name: 'Show the picture of “sound” large' }));
  expect(tools.showLarge).toHaveBeenCalled();
});

test('what is missing can be left out, and a refusal is said', async () => {
  show(check());
  fireEvent.click(screen.getByRole('button', { name: 'Leave that out' }));
  await waitFor(() => expect(inputs()).toEqual([['check-leave', { agentId: 'nova', rowId: 'row1' }]]));
  refusals.set('check-leave', 'That check is over.');
  await waitFor(() =>
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Leave that out' }).disabled).toBe(false),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Leave that out' }));
  await waitFor(() => expect(tools.note).toHaveBeenCalledWith('That check is over.'));
});

test('a finished one can be opened, and says so when it is not running', async () => {
  answers.set('check-open', { asleep: true });
  show(check({ open: { url: 'http://localhost:3000' }, wishes: [wish('sound', 'ok')] }));
  fireEvent.click(screen.getByRole('button', { name: 'Open it' }));
  await waitFor(() => expect(tools.note).toHaveBeenCalledWith('It is not running. Ask Nova to start it.'));
});

test('a running check can be skipped and shows no picture before there is one', () => {
  show(check({ state: 'checking', wishes: [wish('sound', 'open')] }));
  expect(screen.queryByRole('figure')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Skip the check' }));
  expect(inputs()[0]?.[0]).toBe('check-stop');
});

test('an old check keeps its pictures folded', () => {
  show(check(), 1000);
  expect(screen.queryByText('sound seen')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'See the pictures' }));
  expect(screen.getByText('sound seen')).toBeTruthy();
  cleanup();
});
