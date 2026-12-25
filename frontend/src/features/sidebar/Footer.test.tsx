import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { Providers } from '@/app/Providers.tsx';
import { standInNews } from '@/testing/news.tsx';
import type { UpdateProgress } from '@shared/update.ts';
import { timeLeft } from './updateWords.ts';
import { Footer, type FooterNews } from './Footer.tsx';

const { Follow, put } = standInNews<FooterNews>();

afterEach(cleanup);

function show(update: FooterNews['update']) {
  put({ initial: 'S', update });
  render(
    <Providers>
      <Follow>
        {news => <Footer news={news} onAccount={vi.fn()} onConnectApps={vi.fn()} onUpdate={vi.fn()} />}
      </Follow>
    </Providers>,
  );
  return screen.getAllByRole('button').map(button => button.textContent);
}

const progress = {
  phase: 'download' as const,
  percent: 45,
  secondsLeft: 130,
  isOffline: false,
  waitingFor: [],
  trouble: null,
};
const during = (news: Partial<UpdateProgress>) =>
  show({ version: '9.9.9', progress: { ...progress, ...news }, isDone: false });

test('shows the update only when there is one', () => {
  expect(show(null)).toEqual(['S', 'Connect apps']);
  cleanup();
  expect(show({ version: '9.9.9', progress: null, isDone: false })[0]).toBe('Update');
  expect(screen.getByText('Brok 9.9.9')).toBeTruthy();
});

test('shows how far the download is', () => {
  expect(during({})).toEqual(['S', 'Connect apps']);
  expect(screen.getByText('About 2 min left')).toBeTruthy();
  expect(screen.getByText('45%')).toBeTruthy();
  expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('45');
});

test('a size nobody told has no percentage', () => {
  during({ percent: null, secondsLeft: null });
  expect(screen.queryByText(/%/)).toBeNull();
  expect(screen.getByRole('progressbar').hasAttribute('aria-valuenow')).toBe(false);
});

test('every other moment says what happens and what to press', () => {
  const moments: [Partial<UpdateProgress>, string, string | undefined][] = [
    [{ isOffline: true }, 'No internet', 'S'],
    [{ phase: 'check' }, 'Checking the download', 'S'],
    [{ phase: 'wait', waitingFor: ['Nova'] }, 'Restarts when Nova is done', 'Restart now'],
    [{ phase: 'wait', waitingFor: ['Nova', 'Quill'] }, 'Restarts when 2 jobs are done', 'Restart now'],
    [{ phase: 'restart' }, 'Restarting', 'S'],
    [{ phase: 'failed', trouble: 'stopped' }, 'The update stopped', 'Try again'],
    [{ phase: 'failed', trouble: 'stranger' }, 'Not a Brok file', 'Try again'],
    [{ phase: 'failed', trouble: 'space' }, 'Not enough space', 'Try again'],
  ];
  for (const [news, words, button] of moments) {
    expect(during(news)[0]).toBe(button);
    expect(screen.getByText(words)).toBeTruthy();
    cleanup();
  }
  expect(show({ version: '9.9.9', progress: null, isDone: true })[0]).toBe('What is new');
});

test('time left is said in words a person would use', () => {
  expect([null, 20, 61, 4200, 9000].map(timeLeft)).toEqual([
    'Working out the time',
    'Under 1 min left',
    'About 1 min left',
    'About 70 min left',
    'About 3 hours left',
  ]);
});
