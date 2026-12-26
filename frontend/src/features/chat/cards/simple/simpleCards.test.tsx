import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import type { CardMessage, RowBody } from '@shared/chat.ts';
import { NO_TOOLS } from '../../chatTools.ts';
import { row } from '../../testing.ts';
import {
  answerWith,
  asked,
  asksFor,
  newsArrives,
  showChat,
  startChat,
  toldUser,
} from '../../testingScreen.tsx';

const ATTACK = '<img src=x onerror=alert(1)>';
const card = (message: CardMessage, more: Partial<RowBody> = {}) =>
  row('card', { kind: 'send-message', message, ...more });
const more = row('news', { content: 'Something new' });
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(startChat);

test('a secret is sent once, is not kept and never reaches what the page remembers', async () => {
  const secret = card({ type: 'secret-request', secretRequest: { label: 'API key' } });
  showChat([secret]);
  type('API key', 'very-private');
  await newsArrives([secret, more]);
  expect(screen.getByLabelText<HTMLInputElement>('API key').value).toBe('very-private');
  press('Save');
  press('Save');
  await waitFor(() => expect(screen.getByLabelText<HTMLInputElement>('API key').value).toBe(''));
  expect(asksFor('secret')).toEqual([{ entryId: 'card', value: 'very-private' }]);
  expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain('very-private');
  expect(document.body.innerHTML).not.toContain('very-private');
});

test('a secret Brok refuses stays in the box to try again', async () => {
  showChat([card({ type: 'secret-request', secretRequest: { label: 'API key' } })]);
  answerWith({ error: 'Not now' });
  type('API key', 'very-private');
  press('Save');
  await waitFor(() => expect(toldUser).toHaveBeenCalledWith('Not now'));
  expect(screen.getByLabelText<HTMLInputElement>('API key').value).toBe('very-private');
});

test('a form keeps what was typed when news arrives, asks for what is missing and forgets the password', async () => {
  const fields = [
    { id: 'who', label: 'Name', type: 'text', required: true },
    { id: 'pw', label: 'Password', type: 'password', required: true },
  ];
  const form = card({ type: 'user-form', formRequest: { title: 'Sign up', fields } });
  showChat([form]);
  type('Name *', 'Sam');
  await newsArrives([form, more]);
  press('Send');
  expect(toldUser).toHaveBeenCalledWith('Fill in the required fields');
  expect(document.activeElement).toBe(screen.getByLabelText('Password *'));
  expect(asked).not.toHaveBeenCalledWith('form', expect.anything());
  type('Password *', 'hush');
  press('Send');
  await waitFor(() => expect(screen.getByLabelText<HTMLInputElement>('Password *').value).toBe(''));
  expect(asked).toHaveBeenCalledWith('form', {
    agentId: 'nova',
    entryId: 'card',
    values: { who: 'Sam', pw: 'hush' },
  });
  expect(screen.getByLabelText<HTMLInputElement>('Name *').value).toBe('Sam');
});

test('a text message is sent with the words the user changed, not before Send is pressed', async () => {
  const draft = card({ type: 'imessage-draft', draft: { to: 'Sam', body: 'Hi' } });
  showChat([draft]);
  type('Message', 'Hello there');
  await newsArrives([draft, more]);
  expect(asked).not.toHaveBeenCalledWith('draft-send', expect.anything());
  press('Send');
  await waitFor(() =>
    expect(asked).toHaveBeenCalledWith('draft-send', {
      agentId: 'nova',
      entryId: 'card',
      imessage: { body: 'Hello there' },
    }),
  );
});

const choices = (multiSelect: boolean) =>
  card({
    type: 'widget',
    widget: { prompt: 'Which?', options: [{ label: 'Tea' }, { label: 'Cake' }], multiSelect },
  });
const aboutCard = { agentId: 'nova', entryId: 'card' };

test('one press answers a question, and it can be skipped', async () => {
  showChat([choices(false)]);
  press('Tea');
  await waitFor(() => expect(asksFor('widget')).toEqual([{ ...aboutCard, value: 'Tea' }]));
  press('Skip');
  await waitFor(() => expect(asksFor('widget-dismiss')).toEqual([aboutCard]));
});

test('several answers are sent together, and none is not sent', async () => {
  showChat([choices(true)]);
  press('Send');
  expect(toldUser).toHaveBeenCalledWith('Pick at least one');
  press('Tea');
  press('Cake');
  press('Send');
  await waitFor(() => expect(asksFor('widget')).toEqual([{ ...aboutCard, value: 'Tea, Cake' }]));
});

test('a form can be dismissed and a text message discarded', async () => {
  showChat([card({ type: 'user-form', formRequest: { title: 'Sign in', fields: [] } })]);
  press('Dismiss');
  await waitFor(() => expect(asksFor('form-dismiss')).toEqual([aboutCard]));
  await newsArrives([card({ type: 'imessage-draft', draft: { to: 'Sam', body: 'Hi' } })]);
  press('Discard');
  await waitFor(() => expect(asksFor('draft-discard')).toEqual([aboutCard]));
});

test('the hand-off card wins over the kind of message and shows its buttons only while it is open', async () => {
  const handOff = card({ type: 'text', content: 'x' }, { boxRequestId: 'b1', boxInstruction: 'Sign in' });
  const endHandOff = vi.fn();
  showChat([handOff], { handOff: 'b1', tools: { ...NO_TOOLS, endHandOff } });
  fireEvent.click(screen.getByRole('button', { name: "I'm done" }));
  expect(endHandOff).toHaveBeenCalledExactlyOnceWith('b1', false);
  await newsArrives([handOff], { handOff: '' });
  expect(screen.queryByRole('button', { name: "I'm done" })).toBeNull();
});

test('a form that comes filled in says where each answer is from, until it is changed', async () => {
  const fields = [
    { id: 'time', label: 'Time', type: 'text', defaultValue: '20:00', source: 'The free table' },
    { id: 'tel', label: 'Phone', type: 'tel', defaultValue: '+41 79', source: 'About you' },
    { id: 'eat', label: 'Allergies', type: 'text' },
  ];
  const formRequest = { title: 'Taberna Alta', button: 'Send to Taberna Alta', fields };
  showChat([card({ type: 'user-form', formRequest })]);
  expect(screen.getByText('You can skip it')).toBeTruthy();
  expect(screen.getByLabelText('Phone').getAttribute('aria-describedby')).toBe(
    screen.getByText('About you').id,
  );
  type('Time', '21:00');
  expect(screen.queryByText('The free table')).toBeNull();
  press('Send to Taberna Alta');
  const values = { time: '21:00', tel: '+41 79', eat: '' };
  await waitFor(() => expect(asksFor('form')).toEqual([{ ...aboutCard, values }]));
  press('Do it myself');
  await waitFor(() => expect(asksFor('form-dismiss')).toEqual([{ ...aboutCard, escalate: true }]));
});

test('words and addresses from outside never become code', () => {
  const message = { type: 'widget', widget: { prompt: ATTACK, options: [{ label: ATTACK }] } };
  showChat([
    card(message),
    row('f', {
      kind: 'send-message',
      message: { type: 'attachment', url: 'javascript:alert(1)', name: ATTACK, alt: ATTACK },
    }),
    row('h', { kind: 'send-message', boxRequestId: 'b', boxInstruction: ATTACK }),
  ]);
  expect(screen.getAllByText(ATTACK).length).toBeGreaterThan(2);
  expect(document.querySelector('[src=x], [onerror], [href^=javascript], [src^=javascript]')).toBeNull();
});

test('a form starts with the answers the Bot suggested', () => {
  const options = [
    { value: 'a', label: 'A' },
    { value: 'b', label: 'B' },
  ];
  const fields = [
    { id: 'one', label: 'Pick', type: 'select', options, defaultValue: 'b' },
    { id: 'two', label: 'Agree', type: 'checkbox', defaultValue: 'true' },
  ];
  showChat([card({ type: 'user-form', formRequest: { title: 'Hi', fields } })]);
  expect(screen.getByLabelText<HTMLSelectElement>('Pick').value).toBe('b');
  expect(screen.getByLabelText<HTMLInputElement>('Agree').checked).toBe(true);
});
