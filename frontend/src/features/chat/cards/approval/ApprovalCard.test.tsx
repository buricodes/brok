import { screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, test } from 'vitest';
import type { Approval } from '@shared/approval.ts';
import { button, HOSTILE, onProblem, press, resetBrok, sent, settle, showCard } from '../testingAsks.tsx';

const offer: Approval['offer'] = {
  what: [{ text: 'read notes' }, { text: 'read all files' }],
  how: ['free', 'never'],
};
let count = 0;
const request = (more: Partial<Approval> = {}): Approval => ({
  requestId: `request${++count}`,
  status: 'pending',
  title: 'May I read it?',
  command: 'cat notes.txt',
  ...more,
});
const message = (approval: Approval) => ({ type: 'auto-review-approval', approval });

beforeEach(() => resetBrok());

test('nothing is allowed without a press', async () => {
  showCard(message(request({ offer })));
  await settle();
  expect(sent).toEqual([]);
});

test('Allow answers exactly the request on the card, once', async () => {
  const approval = request();
  const { update } = showCard(message(approval));
  press('Allow');
  press('Allow', 2);
  press('Deny');
  await settle();
  expect(sent).toEqual([
    { action: 'approve', body: { requestId: approval.requestId, also: [], resolution: 1 } },
  ]);
  expect(button('Allow').disabled).toBe(true);
  update(message({ ...approval, status: 'approved' }));
  expect(screen.getByRole('status').textContent).toBe('Allowed this once.');
  expect(screen.queryByRole('button', { name: 'Allow' })).toBeNull();
});

test('the second half of a double press never allows the next request', async () => {
  const { update } = showCard(message(request()));
  press('Deny');
  await settle();
  const next = request();
  update(message(next));
  press('Allow', 2);
  await settle();
  expect(sent.map(({ body }) => body.resolution)).toEqual([2]);
  press('Allow');
  await settle();
  expect(sent[1]?.body.requestId).toBe(next.requestId);
});

test('a failed answer can be given again', async () => {
  resetBrok(() => ({ error: 'Brok is away' }));
  showCard(message(request()));
  press('Allow');
  await waitFor(() => expect(onProblem).toHaveBeenCalledWith('Brok is away'));
  expect(button('Allow').disabled).toBe(false);
});

test('a rule is kept as the words on the card say', async () => {
  const approval = request({ offer });
  const { id, update } = showCard(message(approval));
  press('From now on…');
  press(/^Who:/);
  press(/^What:/);
  press(/^When:/);
  expect(button('Who: Every Bot. Click to change')).toBeTruthy();
  press('Keep this rule', 2);
  await settle();
  expect(sent).toEqual([]);
  press('Keep this rule');
  press('Keep this rule');
  await settle();
  expect(sent).toEqual([
    { action: 'rule-keep', body: { requestId: approval.requestId, who: 1, what: 1, how: 'never' } },
  ]);
  update(
    message({
      ...approval,
      status: 'denied',
      rule: { who: 'Every Bot', does: 'read all files', how: 'never' },
    }),
  );
  expect(screen.getByText('Rule kept. Every Bot may never read all files.')).toBeTruthy();
  press('Undo');
  await settle();
  expect(sent[1]).toEqual({ action: 'rule-drop', body: { agentId: 'nova', entryId: id } });
});

test('a request decided long ago is one quiet line', () => {
  showCard(message(request({ status: 'expired', summary: 'Read it' })));
  expect(screen.getByText('Expired · Read it')).toBeTruthy();
  expect(screen.queryByRole('button')).toBeNull();
});

test('words from outside never become code', () => {
  const { container } = showCard(
    message(request({ title: HOSTILE, cardDescription: `${HOSTILE}!`, command: HOSTILE })),
  );
  expect(container.querySelector('img')).toBeNull();
  expect(container.querySelector('code')?.textContent).toBe(HOSTILE);
});
