import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import type { ChatRow } from '@shared/chat.ts';
import { standInBrok } from '@/testing/brok.ts';
import { SentFiles } from './SentFiles.tsx';

beforeEach(() => void standInBrok({ 'file-facts': { facts: null } }));
afterEach(cleanup);

const show = (files: ChatRow[]) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SentFiles files={files} />
    </QueryClientProvider>,
  );
const sent = (id: string, about: object): ChatRow => ({ id, b: { kind: 'user-attachment', ...about } });

test('names and addresses from outside never become code', () => {
  const attack = '<img src=x onerror=alert(1)>';
  const { container } = show([
    sent('a', { name: `${attack}.pdf`, file_path: `/tmp/${attack}` }),
    sent('b', { name: 'odd.mov', file_path: 'data:text/html,<script>alert(1)</script>' }),
  ]);
  expect(container.querySelector('[onerror], script')).toBeNull();
  expect(container.innerHTML).not.toContain('src="data:text');
});

test('a document carries its path for the Finder', () => {
  show([sent('a', { name: 'a.pdf', file_path: '/tmp/a.pdf', size: 2048 })]);
  expect(screen.getByRole('button').dataset.path).toBe('/tmp/a.pdf');
  expect(screen.getByText('2 KB')).toBeTruthy();
});

test('a picture that is gone becomes a file', () => {
  const { container } = show([sent('a', { name: 'a.png', file_path: '/tmp/a.png' })]);
  const picture = container.querySelector('img');
  if (!picture) throw new Error('There is no picture');
  fireEvent.error(picture);
  expect(container.querySelector('img[src*="app/file?"]')).toBeNull();
  expect(container.querySelector('[data-path]')).toBeTruthy();
});
