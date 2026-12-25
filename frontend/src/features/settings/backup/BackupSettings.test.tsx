import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Backup } from '@shared/backup.ts';
import { BackupSettings } from './BackupSettings.tsx';

const DAY = 86_400_000;
const daily = (name: string, daysAgo: number, bytes: number): Backup => ({
  name,
  bytes,
  auto: true,
  at: Date.now() - daysAgo * DAY,
});

let backups: Backup[];
let refusal: string;
let isCancelled: boolean;
let sent: { address: string; body: unknown }[];

function answerTo(address: string, options?: { body: string }) {
  if (address === '/brok/backups') return { backups };
  const body = JSON.parse(options?.body ?? '{}') as { text?: string };
  sent.push({ address, body });
  if (refusal) return { error: refusal };
  if (address === '/brok/backup/restore-file') return isCancelled ? { cancelled: true } : {};
  if (address === '/brok/backup/import-memories') return { added: body.text ? 1 : 0, skipped: 2 };
  return { bytes: 2_500_000 };
}

function show(queries = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  const onSaid = vi.fn();
  render(
    <QueryClientProvider client={queries}>
      <BackupSettings onSaid={onSaid} />
    </QueryClientProvider>,
  );
  return onSaid;
}
const press = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }));
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  backups = [daily('auto new', 0, 3e6), daily('auto old', 1, 4000)];
  refusal = '';
  isCancelled = true;
  sent = [];
  vi.stubGlobal('fetch', (address: string, options?: { body: string }) =>
    Promise.resolve(Response.json(answerTo(address, options))),
  );
});
afterEach(() => {
  type('The answer', '');
  cleanup();
  vi.unstubAllGlobals();
});

test('backs up now and says how big it is', async () => {
  const onSaid = show();
  await screen.findByText(/^Last one .* 3\.0 MB\./);
  await press('Back up now');
  await waitFor(() => expect(onSaid).toHaveBeenCalledWith('Backed up, 2.5 MB'));
});

test('without a backup there is nothing to go back to', async () => {
  backups = [{ ...daily('mine', 0, 10), auto: false }];
  show();
  const choose = await screen.findByRole('button', { name: 'Choose a backup' });
  expect(choose).toHaveProperty('disabled', true);
  screen.getByText('Keeps the last 7 in the Brok folder');
});

test('going back to a day needs a second press on the same day', async () => {
  const onSaid = show();
  await screen.findByText(/^Last one/);
  const [first, second] = screen.getAllByRole('button', { name: 'Restore' });
  if (!first || !second) throw new Error('Two days are missing');
  fireEvent.click(first);
  fireEvent.click(second);
  expect(sent).toEqual([]);
  await press('Go back to this day');
  await waitFor(() => expect(onSaid).toHaveBeenCalledWith('Restored. Brok is opening again.'));
  expect(sent).toEqual([{ address: '/brok/backup/restore-auto', body: { name: 'auto old' } }]);
});

test('restoring from a file asks for the password, then for a second press', async () => {
  const onSaid = show();
  await press('Restore from a file');
  expect(onSaid).toHaveBeenCalledWith("Type the file's password first");
  type('Password for the file', ' secret99 ');
  await press('Restore from a file');
  expect(sent).toEqual([]);
  await press('Replace everything here');
  await waitFor(() =>
    expect(sent).toEqual([{ address: '/brok/backup/restore-file', body: { pass: 'secret99' } }]),
  );
  await screen.findByRole('button', { name: 'Restore from a file' });
  expect(onSaid).toHaveBeenCalledOnce();
});

test('the password is forgotten after an export, and kept when it was refused', async () => {
  refusal = 'Use a password of at least 8 characters.';
  const onSaid = show();
  type('Password for the file', 'short');
  await press('Export');
  await waitFor(() => expect(onSaid).toHaveBeenCalledWith(refusal));
  expect(screen.getByLabelText('Password for the file')).toHaveProperty('value', 'short');
  refusal = '';
  await press('Export');
  await waitFor(() => expect(screen.getByLabelText('Password for the file')).toHaveProperty('value', ''));
});

test('the password is never kept outside the field, and is gone when the page is left', async () => {
  isCancelled = false;
  const queries = new QueryClient();
  const onSaid = show(queries);
  const field = screen.getByLabelText('Password for the file');
  expect(field).toHaveProperty('type', 'password');
  expect(field).toHaveProperty('autocomplete', 'off');
  type('Password for the file', 'secret99');
  await press('Restore from a file');
  await press('Replace everything here');
  const kept = queries.getMutationCache().getAll();
  expect(kept).toHaveLength(1);
  expect(JSON.stringify(kept.map(({ state }) => state))).not.toContain('secret99');
  await waitFor(() => expect(onSaid).toHaveBeenCalledWith('Restored. Brok is opening again.'));
  expect(field).toHaveProperty('value', '');
  type('Password for the file', 'secret99');
  cleanup();
  show(queries);
  expect(screen.getByLabelText('Password for the file')).toHaveProperty('value', '');
  expect(JSON.stringify({ ...localStorage })).not.toContain('secret99');
});

test('memories from another assistant are added and counted', async () => {
  const onSaid = show();
  type('The answer', '- I like tea');
  await press('Add to memories');
  await waitFor(() => expect(onSaid).toHaveBeenCalledWith('Added 1 memory, 2 already known'));
  expect(screen.getByLabelText('The answer')).toHaveProperty('value', '');
});
