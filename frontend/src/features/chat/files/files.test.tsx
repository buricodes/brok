import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { standInBrok } from '@/testing/brok.ts';
import { ChatToolsProvider, NO_TOOLS } from '../chatTools.ts';
import { chatLines } from '../list/chatLines.ts';
import { chatNews, row } from '../testing.ts';
import { BotFiles } from './BotFiles.tsx';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const sent = (id: string, name: string, more = {}) =>
  row(id, { kind: 'send-message', message: { type: 'attachment', url: `http://x/${name}`, name }, ...more });
const step = (id: string, status: string) =>
  row(id, { kind: 'tool-call', name: 'mcp__brok__send_file', status });
const kindsOf = (rows: ReturnType<typeof row>[]) =>
  chatLines(rows, { isLive: false, hasMore: false }).map(({ kind }) => kind);

function show(rows: ReturnType<typeof row>[], facts: unknown = null, brok?: ReturnType<typeof standInBrok>) {
  const asked =
    brok ??
    standInBrok({ 'file-facts': { facts }, 'files-save': { saved: ['/Downloads/a.csv'], missing: 1 } });
  const openFile = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ChatToolsProvider value={{ ...NO_TOOLS, openFile }}>
        <BotFiles rows={rows} around={chatNews(rows)} />
      </ChatToolsProvider>
    </QueryClientProvider>,
  );
  return { asked, openFile };
}
const TABLE = { path: '/sent/a.csv', name: 'a.csv', size: 9, kind: 'table', count: 1 };

test('files sent one after another share a list, and the steps that sent them stay out of sight', () => {
  const rows = [step('s1', 'done'), sent('a', 'a.csv'), step('s2', 'done'), sent('b', 'b.pdf')];
  expect(kindsOf(rows)).toEqual(['bot-files']);
  expect(kindsOf([step('s', 'failed')])).toEqual(['steps']);
  expect(kindsOf([sent('a', 'a.csv'), row('u', { kind: 'user-attachment' })])).toEqual([
    'bot-files',
    'files',
  ]);
  expect(kindsOf([sent('a', 'a.png')])).toEqual(['row']);
  const clip = (url: string) => sent('c', 'c.mp4', { message: { type: 'attachment', url, name: 'c.mp4' } });
  expect(kindsOf([clip('http://127.0.0.1:8799/files/sent-1/c.mp4')])).toEqual(['row']);
  expect(kindsOf([clip('https://example.com/c.mp4')])).toEqual(['bot-files']);
  const authors = ['x', 'y'].map(id => sent(id, 'a.csv', { author: { id, name: id } }));
  expect(kindsOf(authors)).toEqual(['bot-files', 'bot-files']);
});

test('a line opens the file, saves it and tells where it went', async () => {
  const { asked, openFile } = show([sent('a', 'a.csv')], TABLE);
  fireEvent.click(await screen.findByText('1 row'));
  expect(openFile).toHaveBeenCalledWith('http://x/a.csv');
  expect(screen.queryByText(/^Save all/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Save a.csv' }));
  expect(await screen.findByRole('button', { name: 'Show in Finder' })).toBeTruthy();
  expect(screen.getByText('Saved in Downloads, without 1 missing file')).toBeTruthy();
  expect(asked).toHaveBeenCalledWith('files-save', { places: ['http://x/a.csv'] });
});

test('a file that is gone cannot be opened', async () => {
  show([sent('a', 'a.csv')]);
  expect((await screen.findByText('Not there any more')).closest('button')?.disabled).toBe(true);
});

test('a file Brok could not ask about stays open to another try', async () => {
  const asked = standInBrok({ 'file-facts': new Error('No answer') });
  show([sent('a', 'a.csv')], undefined, asked);
  const line = await screen.findByRole('button', { name: /^a\.csv/ });
  await vi.waitFor(() => expect(asked).toHaveBeenCalledTimes(1));
  expect(screen.queryByText('Not there any more')).toBeNull();
  fireEvent.click(line);
  await vi.waitFor(() => expect(asked).toHaveBeenCalledTimes(2));
});

test('many files fold into a pile that opens and closes', async () => {
  const rows = Array.from({ length: 9 }, (_, place) => sent(`f${place}`, `File ${place}.csv`));
  show(rows, TABLE);
  fireEvent.click(screen.getByRole('button', { name: '9 files' }));
  expect(screen.getAllByRole('listitem')).toHaveLength(9);
  fireEvent.click(screen.getByRole('button', { name: 'Show less' }));
  expect(screen.queryByRole('listitem')).toBeNull();
  expect(screen.getByRole('button', { name: 'Save all 9' })).toBeTruthy();
});
