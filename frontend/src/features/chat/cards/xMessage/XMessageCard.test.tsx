import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { XMessage } from '@shared/xMessage.ts';
import { row } from '../../testing.ts';
import {
  actionsAsked,
  aroundWith,
  asked,
  HOSTILE,
  refusals,
  showCard,
  startAgain,
  tools,
} from '../testing.tsx';

let card = 0;
const messageRow = (changes: Partial<XMessage> = {}) =>
  row(`dm${card}`, {
    kind: 'send-message',
    timestampMs: 1,
    message: {
      type: 'x-message',
      dm: {
        id: `dm${card}`,
        handle: 'inesprado',
        name: 'Ines Prado',
        theirs: ['Lunch on Friday?'],
        text: 'Yes, gladly',
        status: 'edit',
        rev: 0,
        ...changes,
      },
    },
  });
const mayPost = aroundWith({ name: 'Quill', mayPost: true });
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const box = () => screen.getByLabelText<HTMLTextAreaElement>('Message');

beforeEach(() => {
  startAgain();
  card++;
});
afterEach(() => vi.useRealTimers());

test('shows who it is for, what they wrote and the draft', () => {
  showCard(messageRow(), mayPost);
  expect(screen.getByText('Ines Prado')).toBeTruthy();
  expect(screen.getByText('@inesprado, private message on X')).toBeTruthy();
  expect(screen.getByText('Lunch on Friday?')).toBeTruthy();
  expect(box().value).toBe('Yes, gladly');
});

test('typing is saved, and Send sends what is on the screen, once', async () => {
  vi.useFakeTimers();
  showCard(messageRow(), mayPost);
  fireEvent.change(box(), { target: { value: 'Yes, at noon' } });
  await act(() => vi.advanceTimersByTimeAsync(1000));
  expect(actionsAsked()).toEqual(['xm-edit']);
  fireEvent.change(box(), { target: { value: 'Yes, at one' } });
  press('Send');
  expect(box().readOnly).toBe(true);
  press('Send');
  await act(() => vi.advanceTimersByTimeAsync(1000));
  expect(actionsAsked()).toEqual(['xm-edit', 'xm-send']);
  expect(asked[1]?.input).toMatchObject({ agentId: 'nova', rev: 0, text: 'Yes, at one' });
});

test('a tone can be chosen and taken back, and a new version wins over typing', async () => {
  const { show } = showCard(messageRow(), mayPost);
  press('Shorter');
  await waitFor(() => expect(asked[0]?.input).toMatchObject({ tone: 'shorter' }));
  fireEvent.change(box(), { target: { value: 'mine' } });
  show(messageRow({ rev: 1, text: 'Yes!', tone: 'shorter' }));
  expect(box().value).toBe('Yes!');
  expect(screen.getByRole('button', { name: 'Shorter' }).getAttribute('aria-pressed')).toBe('true');
  press('Shorter');
  await waitFor(() => expect(asked.at(-1)?.input).toMatchObject({ tone: null }));
});

test('nothing can be sent before the user turns it on', async () => {
  showCard(messageRow(), aroundWith({ name: 'Quill' }));
  expect(screen.queryByRole('button', { name: 'Send' })).toBeNull();
  press('Turn on sending');
  await waitFor(() => expect(tools.changePosting).toHaveBeenCalledWith('nova', { xOn: true }));
  expect(actionsAsked()).toEqual(['x-on']);
});

test('Undo is there while it waits, and gone once it went out', async () => {
  const { show } = showCard(
    messageRow({ status: 'wait', sendAt: Date.now() + 10_000, waitMs: 10_000 }),
    mayPost,
  );
  expect(screen.getByText('Goes out in 10 seconds')).toBeTruthy();
  expect(box().readOnly).toBe(true);
  press('Undo');
  await waitFor(() => expect(actionsAsked()).toEqual(['xm-undo']));
  show(messageRow({ status: 'sent', sentAt: new Date(2026, 0, 1, 9, 5).getTime() }));
  expect(screen.getByText('Sent at 09:05')).toBeTruthy();
  expect(screen.queryByRole('button')).toBeNull();
});

test('once it is going out the card shows what goes out, not what was typed after', () => {
  const { show } = showCard(messageRow(), mayPost);
  fireEvent.change(box(), { target: { value: 'typed too late' } });
  show(messageRow({ status: 'wait', isQueued: true, sendAt: 1, waitMs: 10_000 }));
  expect(box().value).toBe('Yes, gladly');
  expect(screen.getByText('Goes out once Quill’s browser is free')).toBeTruthy();
});

test('trouble is told with the way out, and a doubt is never sent again by itself', async () => {
  const { show } = showCard(messageRow({ fault: { why: 'check', text: 'X wants the passcode.' } }), mayPost);
  expect(screen.getByRole('alert').textContent).toBe('X wants the passcode.');
  press('Open its computer');
  expect(tools.openComputer).toHaveBeenCalled();
  show(messageRow({ status: 'unsure', fault: { why: 'unsure', text: 'The line dropped.' } }));
  expect(screen.getByRole('alert').textContent).toMatch(/Not sure it went out/);
  expect(screen.queryByRole('button', { name: 'Send' })).toBeNull();
  refusals.set('xm-undo', 'Too late');
  press('Open it again');
  await waitFor(() => expect(tools.note).toHaveBeenCalledWith('Too late'));
});

test('what they write stays text', () => {
  const { container } = showCard(messageRow({ theirs: [HOSTILE], name: HOSTILE }), mayPost);
  expect(container.querySelector('img')).toBeNull();
});
