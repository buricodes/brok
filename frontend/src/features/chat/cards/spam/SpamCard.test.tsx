import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, test } from 'vitest';
import type { RealMail, SpamFinds } from '@shared/foundMail.ts';
import { row } from '../../testing.ts';
import { asked, refusals, showCard, startAgain, tools } from '../testing.tsx';

const real = (email: string, more: Partial<RealMail> = {}): RealMail => ({
  email,
  messageId: `<${email}>`,
  sender: 'Lena',
  address: 'lena@friends.example',
  at: Date.now(),
  subject: `Subject ${email}`,
  why: 'You wrote first.',
  place: 'spam',
  ...more,
});
const JUNK = { subject: 'You have won' };
const spamRow = (finds: RealMail[], more: Partial<SpamFinds> = {}, junk = 5) => {
  const lines = [
    ...finds.map(({ email, subject }) => ({ email, subject })),
    ...Array.from({ length: junk }, () => JUNK),
  ];
  return row('spam1', {
    kind: 'send-message',
    timestampMs: 1,
    message: { type: 'spam-card', spam: { lines, real: finds, ...more } },
  });
};
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(startAgain);

test.each<[number, number, string]>([
  [3, 46, 'Three of the 49 are real.'],
  [1, 48, 'One of the 49 is real.'],
  [2, 0, 'Both are real.'],
  [1, 0, 'The only email in your spam is real.'],
])('%i real and %i junk', (count, junk, words) => {
  const finds = Array.from({ length: count }, (_, place) => real(`e${place}`));
  showCard(spamRow(finds, {}, junk));
  expect(screen.getByText(words)).toBeTruthy();
});

test('moves one or all that are left, and can put one back', async () => {
  const { show } = showCard(spamRow([real('a'), real('b'), real('c')]));
  press('Move all three');
  await waitFor(() => expect(asked[0]?.input).toMatchObject({ emails: ['a', 'b', 'c'], place: 'inbox' }));
  show(spamRow([real('a', { place: 'inbox' }), real('b'), real('c')]));
  expect(screen.getByRole('button', { name: 'Move both' })).toBeTruthy();
  await waitFor(() =>
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Undo' }).disabled).toBe(false),
  );
  press('Undo');
  await waitFor(() => expect(asked[1]?.input).toMatchObject({ emails: ['a'], place: 'spam' }));
});

test('asks about Mondays only when there is nothing left to decide', async () => {
  const { show } = showCard(spamRow([real('a')]));
  expect(screen.queryByText('Should I look every Monday?')).toBeNull();
  show(spamRow([real('a')], { isLeft: true }));
  expect(screen.queryByRole('button', { name: 'Move to inbox' })).toBeNull();
  press('Yes, every Monday');
  await waitFor(() => expect(asked[0]).toMatchObject({ action: 'spam-weekly', input: { isWanted: true } }));
  show(spamRow([real('a')], { isLeft: true, weekly: 'yes' }));
  expect(screen.getByRole('status').textContent).toMatch(/every Monday, and only write/);
  show(spamRow([real('a')], { isLeft: true, weekly: 'already' }));
  expect(screen.getByRole('status').textContent).toBe('');
});

test('a failed move is told', async () => {
  refusals.set('spam-move', '“Hello” is not there any more.');
  showCard(spamRow([real('a')]));
  press('Move to inbox');
  await waitFor(() => expect(tools.note).toHaveBeenCalledWith('“Hello” is not there any more.'));
});
