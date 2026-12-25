import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import type { Reminder } from '@shared/reminder.ts';
import { answerWith, cardBox, HOSTILE } from '../testing.tsx';

const onNote = vi.fn();
const reminder: Reminder = {
  status: 'ask',
  title: 'Which bread?',
  text: HOSTILE,
  options: [{ label: 'Rye', note: 'It keeps' }, { label: 'White' }],
  pick: 0,
  why: 'It is good.',
  after: ['I order rye.', ''],
  asked: 1000,
  how: 'once',
};
const message = (change: Partial<Reminder> = {}) => ({
  type: 'ask-again',
  again: { ...reminder, ...change },
});
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => vi.clearAllMocks());

test('an answer, Not now and the habit go to Brok, and words stay words', async () => {
  const { asked, answer } = answerWith({ 'ask-again-how': 'Not today' });
  vi.stubGlobal('fetch', answer);
  const { container } = cardBox({ note: onNote }).show(message());
  expect(container.querySelector('img')).toBeNull();
  expect(screen.getByText(HOSTILE)).toBeTruthy();
  press(/^White/);
  press(/You choose/);
  press('Not now');
  press('once, after a few hours');
  const which = { agentId: 'nova', rowId: 'row1' };
  await waitFor(() =>
    expect(asked).toEqual([
      ['ask-again', { ...which, pick: '1' }],
      ['ask-again', { ...which, pick: 'you' }],
      ['ask-again', { ...which, leave: true }],
      ['ask-again-how', { agentId: 'nova', how: 'daily' }],
    ]),
  );
  await waitFor(() => expect(onNote).toHaveBeenCalledWith('Not today'));
});

test('a question without choices puts the cursor in the message box', () => {
  const input = Object.assign(document.createElement('textarea'), { id: 'input' });
  document.body.append(input);
  cardBox().show(message({ options: [], pick: -1 }));
  press('Answer');
  expect(document.activeElement).toBe(input);
  input.remove();
});

test('what was chosen is said, and can be undone until it is done', () => {
  const { change } = cardBox().show(message({ status: 'going', chose: 0, yours: true }));
  expect(screen.getByRole('status').textContent).toBe('RyeIt is good. I order rye.');
  expect(screen.getByRole('button', { name: 'Undo' })).toBeTruthy();
  change(message({ status: 'done', chose: 1 }));
  expect(screen.getByRole('status').textContent).toBe('WhiteNova carries on with it.');
  expect(screen.queryByRole('button')).toBeNull();
});
