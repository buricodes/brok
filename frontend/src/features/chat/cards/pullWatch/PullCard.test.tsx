import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, test } from 'vitest';
import type { PullWatch } from '@shared/pullWatch.ts';
import { row } from '../../testing.ts';
import { actionsAsked, answers, asked, HOSTILE, refusals, showCard, startAgain, tools } from '../testing.tsx';

let card = 0;
const pullRow = (changes: Partial<PullWatch> = {}) =>
  row(`pw${card}`, {
    kind: 'send-message',
    timestampMs: 1,
    message: {
      type: 'pull-watch',
      pull: {
        id: `pw${card}`,
        link: 'https://github.com/northwind/shop/pull/218',
        repo: 'northwind/shop',
        number: 218,
        title: 'Prices fit on small screens',
        head: 'abc123',
        file: 'src/price.css',
        lines: [
          { kind: 'old', number: 42, text: '  font-size: 32px;' },
          { kind: 'new', number: 42, text: '  flex-wrap: wrap;' },
        ],
        remarks: [{ id: 'c1', who: 'mara', at: Date.now(), text: 'Keep the old name?' }],
        fileCount: 4,
        stage: 'waiting',
        note: 'Waiting for mara',
        ...changes,
      },
    },
  });
const button = (name: string) => screen.queryByRole('button', { name });
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  startAgain();
  card++;
});

test('shows the change, the comments and who it waits for, without a merge button', () => {
  showCard(pullRow());
  expect(screen.getByRole('region', { name: 'Changed lines in src/price.css' }).textContent).toContain(
    'Added:   flex-wrap: wrap;',
  );
  expect(screen.getByText('Keep the old name?')).toBeTruthy();
  expect(screen.getByRole('status').textContent).toBe('Waiting for mara');
  expect(button('Merge it')).toBeNull();
});

test('merging asks once, for exactly the version on the screen', async () => {
  showCard(pullRow({ stage: 'ready', note: 'Only you are left' }));
  press('Merge it');
  press('Merge it');
  await waitFor(() => expect(button('Merge it')).toHaveProperty('disabled', false));
  expect(actionsAsked()).toEqual(['pull-merge']);
  expect(asked[0]?.input).toEqual({ agentId: 'nova', id: `pw${card}`, head: 'abc123' });
});

test('a list read before something new was added is closed, and must be opened again to merge', async () => {
  const lines = [{ kind: 'new', number: 1, text: 'first' }];
  const files = [{ path: 'src/a.css', lines, more: 0 }];
  answers.set('pull-files', { files, left: 3, head: 'abc123' });
  const { show } = showCard(pullRow({ stage: 'ready', note: 'Only you are left' }));
  press('All 4 files');
  await screen.findByText('src/a.css');
  expect(screen.getByText('3 more files on GitHub, not shown here')).toBeTruthy();
  show(pullRow({ stage: 'ready', note: 'Only you are left', head: 'def456', hasNewCode: true }));
  expect(screen.queryByText('src/a.css')).toBeNull();
  expect(button('Merge it')).toBeNull();
  expect(screen.getByRole('status').textContent).toBe('Something new was added. Only you are left');
  press('See what is new');
  await waitFor(() => expect(actionsAsked()).toEqual(['pull-files', 'pull-files']));
});

test('a refused merge is told', async () => {
  refusals.set('pull-merge', 'Something new was added to it.');
  showCard(pullRow({ stage: 'ready' }));
  press('Merge it');
  await waitFor(() => expect(tools.note).toHaveBeenCalledWith('Something new was added to it.'));
});

test('once merged there is nothing left to press but the files and GitHub', () => {
  showCard(pullRow({ stage: 'merged', endedAt: new Date().setHours(11, 42) }));
  expect(screen.getByRole('status').textContent).toBe('Merged 11:42, I stopped watching');
  expect(screen.getAllByRole('button').map(({ textContent }) => textContent)).toEqual([
    'All 4 files',
    'Open on GitHub',
  ]);
});

test('no lines, no comments and trouble still make a calm card', () => {
  const { container } = showCard(
    pullRow({ lines: [], remarks: [], fileCount: 1, title: HOSTILE, fault: 'GitHub does not answer.' }),
  );
  expect(screen.queryByRole('region', { name: /Changed lines/ })).toBeNull();
  expect(screen.getByRole('alert').textContent).toBe('GitHub does not answer.');
  expect(button('The whole change')).toBeTruthy();
  expect(container.querySelector('img')).toBeNull();
});
