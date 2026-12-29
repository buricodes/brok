import { fireEvent, screen, waitFor } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import type { MacWork } from '@shared/macWork.ts';
import { answerWith, cardBox } from './testing.tsx';

const WORK: MacWork = {
  status: 'working',
  startedAt: 1000,
  where: 'Brave, left screen',
  isWaiting: false,
  steps: [
    { words: 'Opening linear.app', kind: 'open', at: 1000, ms: 900, isEarly: true },
    { words: 'Writing to Nova', kind: 'type', at: 2000 },
  ],
};
const message = (more: Partial<MacWork> = {}) => ({ type: 'mac-card', mac: { ...WORK, ...more } });

test('a running job shows its steps, where it is, and can be stopped', async () => {
  const { asked, answer } = answerWith({ 'mac-stop': () => ({ ok: true }) });
  vi.stubGlobal('fetch', answer);
  const { change } = cardBox().show(message());
  expect(screen.getByRole('heading').textContent).toMatch(/ is on your Mac$/);
  expect(screen.getByText(', while you were still speaking')).toBeTruthy();
  expect(screen.getByText('Brave, left screen')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
  await waitFor(() => expect(asked.map(([op]) => op)).toEqual(['mac-stop']));
  change(message({ isWaiting: true }));
  expect(screen.getByRole('heading').textContent).toMatch(/ is waiting for you$/);
});

test('a finished job is one line that opens', () => {
  const { change } = cardBox().show(message({ status: 'done', endedAt: 10_000 }));
  const line = screen.getByRole('button', { name: /On your Mac.*2 steps · 9s/ });
  expect(screen.queryByText('Writing to Nova')).toBeNull();
  fireEvent.click(line);
  expect(screen.getByText('Writing to Nova')).toBeTruthy();
  change(message({ status: 'stopped', endedAt: 10_000 }));
  expect(screen.getByRole('button', { name: /Stopped by you/ })).toBeTruthy();
});
