import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, test } from 'vitest';
import type { CardMessage } from '@shared/chat.ts';
import type { FreelyCard, WorkCard } from '@shared/folders.ts';
import { row } from '../../testing.ts';
import { Card } from '../Card.tsx';
import { answers, asked, aroundWith, startAgain, tools } from '../testing.tsx';

const work = (more: Partial<WorkCard> = {}): CardMessage => ({
  type: 'work-card',
  work: {
    folderId: 'fold',
    folder: 'game',
    before: 'l1',
    after: 'l2',
    title: 'There is a stage now',
    files: 3,
    tookMs: 300_000,
    ...more,
  },
});
const freely = (more: Partial<FreelyCard> = {}): CardMessage => ({
  type: 'freely-card',
  freely: {
    folderId: 'fold',
    folder: 'game',
    asked: ['Run the tests', 'Change a file'],
    isOn: false,
    ...more,
  },
});
const show = (message: CardMessage) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <Card row={row('row1', { kind: 'send-message', message })} around={aroundWith()} />
    </QueryClientProvider>,
  );
const pictures = { pictureBefore: '/a.jpg', pictureAfter: '/b.jpg' };

beforeEach(startAgain);

test('before and now can be slid across', () => {
  show(work(pictures));
  expect(screen.getByText('5 minutes, 3 files. Slide across to see what changed')).toBeTruthy();
  const slider = screen.getByRole('slider', { name: 'Slide between before and now' });
  fireEvent.change(slider, { target: { value: '80' } });
  expect(screen.getByAltText('Before this job').style.clipPath).toBe('inset(0px 20% 0px 0px)');
});

test('one picture or none is shown without a slider', () => {
  const { unmount } = show(work({ pictureAfter: '/b.jpg' }));
  expect(screen.getByAltText('There is a stage now')).toBeTruthy();
  unmount();
  show(work());
  expect(screen.queryByRole('img')).toBeNull();
  expect(screen.getByText('5 minutes, 3 files')).toBeTruthy();
});

test('undo goes to the look before, and asks when the user changed something', async () => {
  answers.set('folder-go', { needsYes: 'You changed something in game yourself.' });
  show(work());
  fireEvent.click(screen.getByRole('button', { name: 'Undo this job' }));
  await screen.findByText('You changed something in game yourself.');
  answers.set('folder-go', {});
  fireEvent.click(screen.getByRole('button', { name: 'Go back anyway' }));
  await waitFor(() => expect(screen.queryByText('You changed something in game yourself.')).toBeNull());
  expect(asked.map(({ input }) => [input.lookId, input.isSure])).toEqual([
    ['l1', false],
    ['l1', true],
  ]);
});

test('an undone job can be brought back, an older one only looked back at', () => {
  const { unmount } = show(work({ isUndone: true }));
  fireEvent.click(screen.getByRole('button', { name: 'Bring it back' }));
  expect(asked[0]?.input.lookId).toBe('l2');
  unmount();
  show(work({ isOld: true, ...pictures }));
  expect(screen.queryByRole('button', { name: 'Undo this job' })).toBeNull();
  expect(screen.queryByRole('slider')).toBeNull();
  expect(screen.getByRole('button', { name: 'All earlier looks' })).toBeTruthy();
});

test('an earlier look can be picked and gone back to', async () => {
  const look = (id: string, title: string) => ({ id, at: 1000, title, picture: '', files: 1 });
  answers.set('folder-looks', { now: 'l2', looks: [look('l1', 'Before'), look('l2', 'The stage')] });
  show(work());
  fireEvent.click(screen.getByRole('button', { name: 'All earlier looks' }));
  await screen.findByText('This is how game is now.');
  fireEvent.click(screen.getByRole('button', { name: /^Before, / }));
  fireEvent.click(screen.getByRole('button', { name: 'Go back to this' }));
  await waitFor(() => expect(asked.some(({ input }) => input.lookId === 'l1')).toBe(true));
});

test('the switch turns the questions off', async () => {
  answers.set('folder-freely', { folders: [] });
  const { unmount } = show(freely());
  expect(screen.getByText('2 questions')).toBeTruthy();
  fireEvent.click(screen.getByRole('switch', { name: 'Let Nova work in game without asking' }));
  await waitFor(() => expect(asked[0]?.input).toEqual({ agentId: 'nova', folderId: 'fold', isOn: true }));
  expect(tools.note).not.toHaveBeenCalled();
  unmount();
  show(freely({ isOn: true }));
  expect(screen.getByText('No more questions')).toBeTruthy();
});
