import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Login } from '@shared/logins.ts';
import { showWithQueries, standInForBrok, TEAM, type Sent } from '@/testing/access.tsx';
import { LoginsSettings } from './LoginsSettings.tsx';

const PASSWORD = 'made up password';
const login = (id: string, name: string): Login => ({
  id,
  name,
  site: `${name.toLowerCase()}.com`,
  user: 'sam@example.com',
  bots: ['brok'],
  ask: true,
});

let logins: Login[];
let refusal: string;
let sent: Sent[];

function show() {
  const onSaid = vi.fn();
  return { onSaid, queries: showWithQueries(<LoginsSettings {...TEAM} onSaid={onSaid} />) };
}
const press = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }));
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  logins = [login('a', 'GitHub'), login('b', 'Spotify')];
  refusal = '';
  sent = [];
  standInForBrok(({ action, body }) => {
    if (action === 'signins') return { logins };
    sent.push({ action, body });
    if (refusal) return { error: refusal };
    if (action === 'signin-add') logins = [...logins, login('c', 'PayPal')];
    if (action === 'signin-remove') logins = logins.filter(({ id }) => id !== body.id);
    if (action === 'signin-bots')
      logins = logins.map(one => (one.id === body.id ? { ...one, ...body } : one));
    return { logins };
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('a new login is saved once and its password is kept nowhere else', async () => {
  const { queries } = show();
  await press('Add a login');
  type('Website', 'paypal.com');
  type('Name or email', 'sam');
  type('Password', PASSWORD);
  await press('Save');
  await screen.findByText('PayPal');
  expect(sent).toEqual([{ action: 'signin-add', body: { site: 'paypal.com', user: 'sam', pass: PASSWORD } }]);
  expect(screen.getByLabelText('Password')).toHaveProperty('value', '');
  expect(screen.getByLabelText('Password').getAttribute('type')).toBe('password');
  expect(screen.getByLabelText('Password').getAttribute('autocomplete')).toBe('new-password');
  expect(JSON.stringify({ ...localStorage })).not.toContain(PASSWORD);
  expect(screen.getByRole('button', { name: 'Add a login' }).getAttribute('aria-expanded')).toBe('false');
  expect(
    JSON.stringify(
      queries
        .getQueryCache()
        .getAll()
        .map(query => query.state),
    ),
  ).not.toContain(PASSWORD);
});

test('after leaving, the website is still there and the password is gone', async () => {
  show();
  await press('Add a login');
  type('Website', 'left.com');
  type('Password', PASSWORD);
  cleanup();
  show();
  await press('Add a login');
  expect(screen.getByLabelText('Website')).toHaveProperty('value', 'left.com');
  expect(screen.getByLabelText('Password')).toHaveProperty('value', '');
});

test('a refused login keeps what was typed and says why', async () => {
  refusal = 'Enter the website, such as example.com.';
  show();
  await press('Add a login');
  type('Name or email', 'sam');
  await press('Save');
  expect((await screen.findByRole('alert')).textContent).toBe(refusal);
  expect(screen.getByLabelText('Name or email')).toHaveProperty('value', 'sam');
  await press('Close');
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
});

test('a face lets that Bot in or out, for that login only', async () => {
  show();
  await press('Nova may use the GitHub login');
  await press('Brok may use the GitHub login');
  expect(sent.map(({ body }) => body)).toEqual([
    { id: 'a', bots: ['brok', 'nova'] },
    { id: 'a', bots: ['nova'] },
  ]);
});

test('signing in by itself is one press away and one press back', async () => {
  show();
  await press('Asks you first. Change it for GitHub');
  expect(sent).toEqual([{ action: 'signin-ask', body: { id: 'a', ask: false } }]);
});

test('a new password is sent and only then the field closes', async () => {
  const { onSaid } = show();
  await press('More for Spotify');
  await press('New password');
  type('New password for Spotify', PASSWORD);
  refusal = 'Enter the password.';
  const [, save] = screen.getAllByRole('button', { name: 'Save' });
  if (save) fireEvent.click(save);
  await waitFor(() => expect(onSaid).toHaveBeenCalledWith(refusal));
  expect(screen.getByLabelText('New password for Spotify')).toHaveProperty('value', PASSWORD);
  refusal = '';
  fireEvent.submit(screen.getByLabelText('New password for Spotify'));
  await waitFor(() => expect(onSaid).toHaveBeenCalledWith('The new password is saved.'));
  expect(sent.at(-1)).toEqual({ action: 'signin-pass', body: { id: 'b', pass: PASSWORD } });
  expect(screen.queryByLabelText('New password for Spotify')).toBeNull();
});

test('removing asks first, and Keep it changes nothing', async () => {
  show();
  await press('More for GitHub');
  await press('Keep it');
  expect(sent).toEqual([]);
  await press('More for GitHub');
  expect(sent).toEqual([]);
  await press('Remove the login for GitHub');
  await waitFor(() => expect(screen.queryByText('GitHub')).toBeNull());
  expect(sent).toEqual([{ action: 'signin-remove', body: { id: 'a' } }]);
});

test('a refused removal leaves the question open and says why', async () => {
  refusal = 'Not allowed today';
  const { onSaid } = show();
  await press('More for GitHub');
  await press('Remove the login for GitHub');
  await waitFor(() => expect(onSaid).toHaveBeenCalledWith(refusal));
  expect(screen.getByRole('button', { name: 'Remove the login for GitHub' })).toBeTruthy();
});

test('with no logins it says how the first one gets here', async () => {
  logins = [];
  show();
  expect(await screen.findByText(/^Nothing here yet/)).toBeTruthy();
});
