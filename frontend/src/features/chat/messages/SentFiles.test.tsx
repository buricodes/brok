import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import type { ChatRow } from '@shared/chat.ts';
import { SentFiles } from './SentFiles.tsx';

afterEach(cleanup);
const sent = (id: string, about: object): ChatRow => ({ id, b: { kind: 'user-attachment', ...about } });

test('names and addresses from outside never become code', () => {
  const attack = '<img src=x onerror=alert(1)>';
  const { container } = render(
    <SentFiles
      files={[
        sent('a', { name: `${attack}.pdf`, file_path: `/tmp/${attack}` }),
        sent('b', { name: 'odd.mov', file_path: 'data:text/html,<script>alert(1)</script>' }),
      ]}
    />,
  );
  expect(container.querySelector('[onerror], script')).toBeNull();
  expect(container.innerHTML).not.toContain('src="data:text');
});

test('a document carries its path for the Finder', () => {
  render(<SentFiles files={[sent('a', { name: 'a.pdf', file_path: '/tmp/a.pdf', size: 2048 })]} />);
  expect(screen.getByTitle(/^Click to open, Command/).dataset.path).toBe('/tmp/a.pdf');
  expect(screen.getByText('2 KB')).toBeTruthy();
});

test('a picture that is gone becomes a file', () => {
  const { container } = render(<SentFiles files={[sent('a', { name: 'a.png', file_path: '/tmp/a.png' })]} />);
  const picture = container.querySelector('img');
  if (!picture) throw new Error('There is no picture');
  fireEvent.error(picture);
  expect(container.querySelector('img')).toBeNull();
  expect(container.querySelector('[data-path]')).toBeTruthy();
});
