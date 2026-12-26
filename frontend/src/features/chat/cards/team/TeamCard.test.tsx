import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import type { TeamPart, TeamWork } from '@shared/postedCards.ts';
import { row } from '../../testing.ts';
import { aroundWith, asked, HOSTILE, showCard, startAgain, tools } from '../testing.tsx';

const part = (more: Partial<TeamPart>): TeamPart => ({
  bot: 'nova',
  kind: 'words',
  job: 'Write the invitation',
  doing: '',
  isWorking: false,
  isDone: false,
  ...more,
});
const ask = vi.fn();
const rowOf = (team: TeamWork) => row('team', { kind: 'send-message', message: { type: 'team-card', team } });
const around = { ...aroundWith(), tools: { ...tools, ask } };
const button = { label: 'Send it', words: 'Send the invitations' };

beforeEach(startAgain);

test('says for every part whether it waits, runs, rests or is done', () => {
  showCard(
    rowOf({
      title: 'Dinner',
      parts: [
        part({}),
        part({ isWorking: true }),
        part({ doing: 'Asking' }),
        part({ isDone: true, doing: 'Ready' }),
      ],
    }),
    around,
  );
  for (const words of [
    'Write the invitation, not started yet',
    'Write the invitation',
    'Paused: Asking',
    'Ready',
  ])
    expect(screen.getByText(words)).toBeTruthy();
});

test('the button waits for everybody, then goes once', async () => {
  const parts = [
    part({ isDone: true, words: 'Hi all' }),
    part({ kind: 'sum', amount: 120, isWorking: true }),
  ];
  const { show } = showCard(rowOf({ title: 'Dinner', parts, button, limit: 100, currency: 'EUR' }), around);
  expect(screen.getByRole('button', { name: /^Waiting for/ })).toHaveProperty('disabled', true);
  expect(screen.getByText('€20 over your limit')).toBeTruthy();
  const done = parts.map(each => ({ ...each, isDone: true }));
  show(rowOf({ title: 'Dinner', parts: done, button }), around);
  fireEvent.click(screen.getByRole('button', { name: 'Send it' }));
  await vi.waitFor(() => expect(ask).toHaveBeenCalledWith('Send the invitations'));
  expect(asked.map(({ action }) => action)).toEqual(['team-ask']);
  show(rowOf({ title: 'Dinner', parts: done, button, isAsked: true }), around);
  expect(screen.queryByRole('button')).toBeNull();
});

test('shows words as words and counts people it has no room for', () => {
  const people = Array.from({ length: 11 }, (_, place) => `Person ${place}`);
  const { container } = showCard(
    rowOf({ title: HOSTILE, parts: [part({ words: HOSTILE, people }), part({ doing: HOSTILE })] }),
    around,
  );
  expect(container.querySelector('img[src=x]')).toBeNull();
  expect(screen.getByText('+3')).toBeTruthy();
});
