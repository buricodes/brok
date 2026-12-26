import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { standInBrok } from '@/testing/brok.ts';
import { FileViewer } from './index.ts';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const factsOf = (kind: string, name: string, count: number | null = 2) => ({
  facts: { path: `/files/${name}`, name, size: 2048, kind, count },
});

function show(answers: Record<string, unknown>) {
  const asked = standInBrok(answers);
  const onAsk = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <FileViewer place="/files/a" onAsk={onAsk} onClose={() => {}} />
    </QueryClientProvider>,
  );
  return { asked, onAsk };
}
const button = (name: string | RegExp) => screen.findByRole('button', { name });
const firstCells = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map(row => row.firstElementChild?.textContent);

test('a table sorts by a column and comes back to its own order', async () => {
  const rows = [
    ['Hug', '1,284.50'],
    ['Jo', '45.00'],
    ['Post', '−219.00'],
  ];
  const { onAsk } = show({
    'file-facts': factsOf('table', 'bills.csv', 3),
    'file-table': { columns: ['Company', 'Amount'], rows, total: 3 },
  });
  const amount = await button('Amount');
  expect(screen.getByText('3 rows, 2 columns')).toBeTruthy();
  fireEvent.click(amount);
  expect(firstCells()).toEqual(['Post', 'Jo', 'Hug']);
  fireEvent.click(amount);
  expect(firstCells()).toEqual(['Hug', 'Jo', 'Post']);
  expect(screen.getByRole('columnheader', { name: 'Amount' }).ariaSort).toBe('descending');
  fireEvent.click(amount);
  expect(firstCells()).toEqual(['Hug', 'Jo', 'Post']);
  fireEvent.click(await button('Ask'));
  expect(onAsk).toHaveBeenCalledWith(expect.objectContaining({ path: '/files/bills.csv' }));
});

test('a zip saves what is ticked, and a folder ticks all it holds', async () => {
  const entries = [
    { id: 0, path: 'Receipts/a.pdf', size: 10 },
    { id: 1, path: 'Receipts/b.pdf', size: 10 },
    { id: 2, path: 'Read me.txt', size: 10 },
  ];
  const { asked } = show({
    'file-facts': factsOf('archive', 'Post.zip', 3),
    'file-archive': { entries, total: 6000, isLocked: false },
    'archive-save': { saved: ['/Downloads/Post'], missing: 0 },
  });
  const folder = await screen.findByRole('checkbox', { name: /^Receipts/ });
  expect(screen.getByText(/These are the first 3 files/)).toBeTruthy();
  fireEvent.click(await button('Save all'));
  await button('Show in Finder');
  expect(asked).toHaveBeenCalledWith('archive-save', { place: '/files/a', ids: undefined });
  fireEvent.click(folder);
  fireEvent.click(screen.getByRole('checkbox', { name: /^a\.pdf/ }));
  expect(folder.ariaChecked).toBe('mixed');
  fireEvent.click(await button('Save 1 file'));
  await button('Show in Finder');
  expect(asked).toHaveBeenCalledWith('archive-save', { place: '/files/a', ids: [1] });
  fireEvent.click(folder);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save 2 files' })).toBeTruthy());
});

test('a damaged zip and a missing file say so', async () => {
  show({
    'file-facts': factsOf('archive', 'Post.zip', null),
    'file-archive': new Error('This zip is damaged'),
  });
  expect(await screen.findByText(/This zip is damaged/)).toBeTruthy();
  cleanup();
  show({ 'file-facts': { facts: null } });
  expect(await screen.findByText('That file is not there any more.')).toBeTruthy();
});

test('a long PDF shows its first page and offers the rest', async () => {
  show({ 'file-facts': factsOf('pdf', 'Plan.pdf', 12) });
  const page = await screen.findByAltText('The first page of Plan.pdf');
  fireEvent.load(page);
  expect(await button('Open all 12 pages')).toBeTruthy();
  fireEvent.error(page);
  expect(await screen.findByText(/cannot show this file/)).toBeTruthy();
});

test('an HTML file opens sealed in a frame', async () => {
  show({ 'file-facts': factsOf('page', 'Plan.html') });
  const titled = await screen.findAllByTitle('Plan.html');
  const frame = titled.find(({ tagName }) => tagName === 'IFRAME');
  expect(frame?.getAttribute('sandbox')).toBe('allow-scripts');
  expect(frame?.getAttribute('src')).toMatch(/^\/brok\/app\/html-frame\?path=/);
});
