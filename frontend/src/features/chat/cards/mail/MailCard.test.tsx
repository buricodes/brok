import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Mail } from '@shared/mailCard.ts';
import { row } from '../../testing.ts';
import { actionsAsked, asked, refusals, showCard, startAgain, tools } from '../testing.tsx';

const picked = vi.hoisted(() => ({ files: [] as File[] }));
vi.mock('@/lib/pickFiles.ts', () => ({ pickFiles: async () => picked.files }));

let card = 0;
const mailRow = (changes: Partial<Mail> = {}) =>
  row(`mail${card}`, {
    kind: 'send-message',
    timestampMs: 1,
    message: {
      type: 'mail-card',
      mail: {
        id: `mail${card}`,
        from: 'sam@example.com',
        to: 'Ana <ana@example.com>',
        cc: '',
        subject: 'Hello',
        body: 'Hi Ana',
        status: 'edit',
        rev: 1,
        files: [],
        ...changes,
      },
    },
  });
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const valueOf = (label: string) => screen.getByLabelText<HTMLInputElement>(label).value;

beforeEach(() => {
  startAgain();
  card++;
});
afterEach(() => vi.useRealTimers());

test('typing is saved once, after a short rest, and never sends', async () => {
  vi.useFakeTimers();
  showCard(mailRow());
  type('Message', 'Hi A');
  type('Message', 'Hi Ana and Bo');
  expect(asked).toEqual([]);
  await act(() => vi.advanceTimersByTimeAsync(3000));
  expect(actionsAsked()).toEqual(['mail-edit']);
  expect(asked[0]?.input).toMatchObject({ agentId: 'nova', id: `mail${card}`, body: 'Hi Ana and Bo' });
});

test('news keeps what was typed until the Bot writes the email again', () => {
  vi.useFakeTimers();
  const { show } = showCard(mailRow());
  const message = screen.getByLabelText('Message');
  type('Message', 'My words');
  show(mailRow({ files: [{ path: '/a.zip', name: 'a.zip', size: 20 }] }));
  expect(screen.getByLabelText('Message')).toBe(message);
  expect(valueOf('Message')).toBe('My words');
  show(mailRow({ rev: 2, body: 'Written again' }));
  expect(valueOf('Message')).toBe('Written again');
});

test('two quick presses on Send ask once, with the words on the screen', async () => {
  showCard(mailRow());
  press('To Ana, change');
  type('To', 'bo@example.com');
  press('Send');
  press('Send');
  await waitFor(() =>
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Send' }).disabled).toBe(false),
  );
  expect(actionsAsked()).toEqual(['mail-send']);
  expect(asked[0]?.input).toMatchObject({ to: 'bo@example.com', subject: 'Hello', body: 'Hi Ana' });
});

test('sending drops the save that was still waiting', async () => {
  vi.useFakeTimers();
  showCard(mailRow());
  type('Message', 'Last words');
  press('Send');
  await act(() => vi.advanceTimersByTimeAsync(3000));
  expect(actionsAsked()).toEqual(['mail-send']);
});

test('a wrong address is told and the To line gets the cursor', async () => {
  refusals.set('mail-send', 'That is not an email address.');
  showCard(mailRow({ to: 'ana' }));
  press('Send');
  await waitFor(() => expect(tools.note).toHaveBeenCalledWith('That is not an email address.'));
  expect(document.activeElement).toBe(screen.getByLabelText('To'));
});

test('while it waits there is only Undo', async () => {
  showCard(mailRow({ status: 'wait', sendAt: Date.now() + 5900, waitMs: 10_000 }));
  expect(screen.getByRole('status').textContent).toBe('Sending to Ana');
  expect(screen.getByText('in 6')).toBeTruthy();
  const clock = document.querySelector<HTMLElement>('[data-clock]');
  expect(clock?.style.animationDuration).toBe('10000ms');
  expect(parseInt(clock?.style.animationDelay ?? '')).toBeLessThanOrEqual(-4000);
  expect(screen.getAllByRole('button')).toHaveLength(1);
  press('Undo');
  await waitFor(() => expect(actionsAsked()).toEqual(['mail-undo']));
});

test.each<[Partial<Mail>, string]>([
  [{ status: 'sending' }, 'Sending to Ana'],
  [{ status: 'keeping' }, 'Keeping it in your Drafts'],
  [
    { status: 'sent', sentAt: 1, to: 'a@x.example, b@x.example, c@x.example' },
    'Sent to a@x.example and 2 others',
  ],
  [{ status: 'kept' }, 'Kept in your Drafts'],
  [{ status: 'kept', where: 'mail' }, 'Open in Mail'],
  [{ status: 'unsure', fault: 'The line dropped.' }, 'Not sure it went out'],
])('%o cannot be sent again', (changes, title) => {
  showCard(mailRow(changes));
  expect(screen.getByRole('status').textContent).toBe(title);
  expect(screen.queryByRole('button', { name: 'Send' })).toBeNull();
});

test('refused addresses are told', () => {
  showCard(mailRow({ status: 'sent', refused: ['q@example.com'] }));
  expect(screen.getByText('These addresses were refused: q@example.com.')).toBeTruthy();
});

test('a tone is asked once, waits, and pressing it again goes back', async () => {
  const { show } = showCard(mailRow());
  type('Message', 'Mine');
  press('Warmer');
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Send' }).disabled).toBe(true);
  expect(screen.getByLabelText<HTMLTextAreaElement>('Message').readOnly).toBe(true);
  expect(screen.getByRole('button', { name: 'Warmer' }).getAttribute('aria-pressed')).toBe('true');
  await waitFor(() =>
    expect(asked[0]).toMatchObject({ action: 'mail-tone', input: { tone: 'warmer', body: 'Mine' } }),
  );
  show(mailRow({ rev: 2, body: 'Dear Ana', tone: 'warmer', original: 'Mine' }));
  expect(valueOf('Message')).toBe('Dear Ana');
  await waitFor(() => expect(screen.getByLabelText<HTMLTextAreaElement>('Message').readOnly).toBe(false));
  press('Warmer');
  await waitFor(() => expect(asked[1]).toMatchObject({ action: 'mail-tone', input: { tone: null } }));
});

test('a signature can be added and is saved', async () => {
  vi.useFakeTimers();
  showCard(mailRow());
  press('Add a signature');
  type('Signature', 'Sam');
  await act(() => vi.advanceTimersByTimeAsync(3000));
  expect(asked.at(-1)).toMatchObject({ action: 'mail-edit', input: { signature: 'Sam' } });
});

test('files are added one by one and can be removed', async () => {
  picked.files = [new File(['a'], 'a.png'), new File(['b'], 'b.png')];
  const { show } = showCard(mailRow());
  press('Add a file');
  const each = ['upload-begin', 'upload-done', 'mail-file'];
  await waitFor(() => expect(actionsAsked()).toEqual([...each, ...each]));
  expect(asked[2]?.input).toMatchObject({ path: '/up/file.png', name: 'a.png', body: 'Hi Ana' });
  show(mailRow({ files: [{ path: '/up/a.png', name: 'a.png', size: 1 }] }));
  press('Remove a.png');
  await waitFor(() =>
    expect(asked.at(-1)).toMatchObject({ action: 'mail-unfile', input: { path: '/up/a.png' } }),
  );
});

test('asking for a change quotes the email', async () => {
  showCard(mailRow());
  press('Ask Nova to change it');
  await waitFor(() => expect(tools.quote).toHaveBeenCalledWith('The email', 'Hi Ana'));
});

test('the copy lines open with the cursor in it', () => {
  showCard(mailRow());
  press('Cc, Bcc');
  expect(document.activeElement).toBe(screen.getByLabelText('Cc'));
});

test('words from outside never become code', () => {
  const attack = '<img src=x onerror=alert(1)>';
  const files = [{ path: '/a"onerror="x.png', name: `${attack}.png`, size: 1 }];
  const { show } = showCard(mailRow({ to: attack, subject: attack, body: attack, fault: attack, files }));
  const isClean = () => expect(document.querySelector('img[src=x], [onerror]')).toBeNull();
  isClean();
  show(mailRow({ status: 'wait', subject: attack, body: attack, sendAt: 1, waitMs: 1 }));
  isClean();
  expect(screen.getByText(attack)).toBeTruthy();
});

test('nothing can be typed while a rewrite is on its way', async () => {
  showCard(mailRow());
  press('Shorter');
  for (const field of ['Subject', 'Message', 'Signature', 'To'])
    for (const line of screen.queryAllByLabelText<HTMLTextAreaElement>(field, {
      selector: 'input, textarea',
    }))
      expect(line.readOnly).toBe(true);
  await waitFor(() => expect(asked[0]).toMatchObject({ action: 'mail-tone', input: { rev: 1 } }));
});

test('the bar folds together only when the email was open just before', () => {
  const { show, unmount } = showCard(mailRow());
  show(mailRow({ status: 'sending' }));
  expect(document.querySelector('.animate-send-bar')).toBeTruthy();
  unmount();
  showCard(mailRow({ status: 'sent', sentAt: 1 }));
  expect(document.querySelector('.animate-send-bar')).toBeNull();
});
