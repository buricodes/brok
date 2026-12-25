import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, test } from 'vitest';
import { HOSTILE, onProblem, press, resetBrok, sent, settle, showCard } from '../testingAsks.tsx';

const PASSWORD = 'correct horse';
const saved = [
  { id: 'one', user: 'sam@example.com', used: 1, at: 1 },
  { id: 'two', user: 'other@example.com', used: 0, at: 1 },
];
const message = (more: object = {}) => ({
  type: 'login-ask',
  ask: {
    status: 'ask',
    site: 'example.com',
    host: 'www.example.com',
    name: 'Example',
    options: saved,
    pick: 'one',
    ...more,
  },
});
const passwordField = () => screen.getByLabelText<HTMLInputElement>('Password');
function typeLogin() {
  fireEvent.change(screen.getByLabelText('Name or email'), { target: { value: 'sam' } });
  fireEvent.change(passwordField(), { target: { value: PASSWORD } });
}

beforeEach(() => {
  resetBrok();
  localStorage.clear();
});

test('a saved login is used without its password, with one press', async () => {
  const { id } = showCard(message());
  press('Sign in for me', 2);
  await settle();
  expect(sent).toEqual([]);
  fireEvent.keyDown(screen.getByRole('radio', { name: /sam/ }), { key: 'ArrowDown' });
  press('Sign in for me');
  press('Always for Nova');
  await settle();
  expect(sent).toEqual([{ action: 'signin-reply', body: { id, act: 'go', pick: 'two' } }]);
});

test('a typed password goes to Brok once and is then forgotten', async () => {
  const { id, container } = showCard(message());
  press('Another login');
  typeLogin();
  expect(passwordField().type).toBe('password');
  press('Save and sign in');
  await waitFor(() => expect(screen.queryByLabelText('Password')).toBeNull());
  expect(sent).toEqual([
    { action: 'signin-reply', body: { id, act: 'go', pick: 'one', user: 'sam', pass: PASSWORD } },
  ]);
  press('Another login');
  expect(passwordField().value).toBe('');
  expect(JSON.stringify(localStorage) + location.href + container.innerHTML).not.toContain(PASSWORD);
});

test('a typed password is gone after going back to a saved login or leaving the question', () => {
  const { update } = showCard(message());
  press('Another login');
  typeLogin();
  press('Use a saved login');
  press('Another login');
  expect(passwordField().value).toBe('');
  typeLogin();
  update(message({ status: 'typing' }));
  update(message());
  expect(passwordField().value).toBe('');
});

test('a refusal never carries the password', async () => {
  const { id } = showCard(message({ options: [], pick: '' }));
  typeLogin();
  press('Not now');
  await settle();
  expect(sent).toEqual([{ action: 'signin-reply', body: { id, act: 'no', pick: '' } }]);
});

test('missing words are asked for instead of sent', async () => {
  showCard(message({ options: [] }));
  press('Save and sign in');
  expect(onProblem).toHaveBeenCalledWith('Enter the name or email you sign in with.');
  fireEvent.change(screen.getByLabelText('Name or email'), { target: { value: 'sam' } });
  press('Always for Nova');
  expect(onProblem).toHaveBeenLastCalledWith('Enter the password.');
  expect(document.activeElement).toBe(passwordField());
  await settle();
  expect(sent).toEqual([]);
});

test('words from outside never become code', () => {
  const { container } = showCard(message({ why: HOSTILE, name: HOSTILE, site: HOSTILE, fault: HOSTILE }));
  expect(container.querySelector('img')).toBeNull();
});
