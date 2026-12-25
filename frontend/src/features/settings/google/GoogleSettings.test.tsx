import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { GoogleFile, GoogleFiles } from '@shared/googleFiles.ts';
import { showWithQueries, standInForBrok, TEAM, type Sent } from '@/testing/access.tsx';
import { GoogleSettings } from './GoogleSettings.tsx';

const SECRET = 'made-up-secret';
const file = (id: string, name: string, more: Partial<GoogleFile> = {}): GoogleFile => ({
  id,
  name,
  kind: 'sheet',
  account: 'sam@example.com',
  bots: [],
  mode: 'ask',
  made: '',
  editedAt: Date.now(),
  changedAt: 0,
  changedBy: '',
  gone: false,
  ...more,
});

let google: GoogleFiles;
let refusal: string;
let sent: Sent[];

function show() {
  const onSaid = vi.fn();
  return { onSaid, queries: showWithQueries(<GoogleSettings {...TEAM} onSaid={onSaid} />) };
}
const press = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }));

beforeEach(() => {
  google = {
    ready: true,
    wait: false,
    fault: '',
    added: 0,
    accounts: [{ email: 'sam@example.com', out: false }],
    files: [file('a', 'Budget'), file('b', 'Report', { made: 'Nova' })],
  };
  refusal = '';
  sent = [];
  standInForBrok(({ action, body }) => {
    if (action === 'gfiles') return google;
    sent.push({ action, body });
    if (refusal) return { error: refusal };
    if (action === 'gfiles-open' || action === 'gfiles-reopen') return { ok: true };
    if (action === 'gfiles-client') google = { ...google, ready: true };
    if (action === 'gfiles-pick') google = { ...google, wait: true };
    if (action === 'gfiles-cancel') google = { ...google, wait: false };
    if (action === 'gfiles-out') google = { ...google, accounts: [] };
    return google;
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('picked files and files made by Bots are two lists', async () => {
  show();
  expect(await screen.findByRole('heading', { name: 'Files you picked' })).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Made by your Bots' })).toBeTruthy();
  expect(screen.getByText(/^Sheet, Nova made it today at/)).toBeTruthy();
});

test('who may use a file and how is sent for that file', async () => {
  show();
  await press('Nova may use Budget');
  const mode = screen.getByLabelText('What Bots may do with Budget');
  fireEvent.change(mode, { target: { value: 'read' } });
  expect(sent).toEqual([
    { action: 'gfiles-bots', body: { id: 'a', bots: ['nova'] } },
    { action: 'gfiles-mode', body: { id: 'a', mode: 'read' } },
  ]);
});

test('taking a file away asks first', async () => {
  show();
  await press('Take Budget away');
  expect(sent).toEqual([]);
  await press('Take Budget away from your Bots');
  expect(sent).toEqual([{ action: 'gfiles-remove', body: { id: 'a' } }]);
});

test('picking files waits for the browser, and can be opened again or cancelled', async () => {
  show();
  await press('Pick files in Google');
  expect((await screen.findByRole('status')).textContent).toBe('Pick your files in the browser window');
  await press('Open it again');
  await press('Cancel');
  await screen.findByRole('button', { name: 'Pick files in Google' });
  expect(sent.map(({ action }) => action)).toEqual(['gfiles-pick', 'gfiles-reopen', 'gfiles-cancel']);
});

test('the key is saved once and its secret is kept nowhere else', async () => {
  google = { ...google, ready: false, files: [], accounts: [] };
  const { queries } = show();
  fireEvent.change(await screen.findByLabelText('Client ID'), { target: { value: 'made-up-id' } });
  fireEvent.change(screen.getByLabelText('Client secret'), { target: { value: SECRET } });
  refusal = 'Paste the client secret as well.';
  await press('Save');
  expect((await screen.findByRole('alert')).textContent).toBe(refusal);
  refusal = '';
  await press('Save');
  await screen.findByRole('button', { name: 'Pick files in Google' });
  expect(sent.at(-1)).toEqual({ action: 'gfiles-client', body: { id: 'made-up-id', secret: SECRET } });
  expect(
    JSON.stringify(
      queries
        .getQueryCache()
        .getAll()
        .map(query => query.state),
    ),
  ).not.toContain(SECRET);
});

test('nothing of the key is left after leaving, as the first field takes the whole key file too', async () => {
  google = { ...google, ready: false, files: [], accounts: [] };
  show();
  fireEvent.change(await screen.findByLabelText('Client ID'), {
    target: { value: `{"secret":"${SECRET}"}` },
  });
  fireEvent.change(screen.getByLabelText('Client secret'), { target: { value: SECRET } });
  cleanup();
  show();
  expect(await screen.findByLabelText('Client ID')).toHaveProperty('value', '');
  expect(screen.getByLabelText('Client secret')).toHaveProperty('value', '');
  expect(screen.getByLabelText('Client secret').getAttribute('type')).toBe('password');
});

test('a signed out account is named and the button says what to do', async () => {
  google = { ...google, accounts: [{ email: 'sam@example.com', out: true }] };
  show();
  expect(await screen.findByText('Google signed you out of sam@example.com.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Sign in and pick again' })).toBeTruthy();
});

test('disconnecting asks first and names the account it leaves', async () => {
  show();
  await press('Disconnect Google');
  await press('Stay connected');
  await press('Disconnect Google');
  expect(sent).toEqual([]);
  await press('Disconnect');
  await screen.findByRole('button', { name: 'Use another key' });
  expect(sent).toEqual([{ action: 'gfiles-out', body: { email: 'sam@example.com' } }]);
});

test('a refusal is said', async () => {
  refusal = 'Google could not be reached.';
  const { onSaid } = show();
  await press('Pick files in Google');
  await waitFor(() => expect(onSaid).toHaveBeenCalledWith(refusal));
});
