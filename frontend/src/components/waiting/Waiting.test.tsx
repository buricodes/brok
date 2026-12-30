import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Waiting } from './Waiting.tsx';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const later = (ms: number) => act(() => vi.advanceTimersByTime(ms));

function show(onTryAgain: () => void) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Waiting what="your library" onTryAgain={onTryAgain}>
        <i />
      </Waiting>
    </QueryClientProvider>,
  );
}

test('says it is late only after five seconds, and starts counting again after a new try', () => {
  const tryAgain = vi.fn();
  show(tryAgain);
  expect(screen.getByText('Getting your library')).toBeTruthy();
  later(4900);
  expect(screen.queryByText('Still getting your library')).toBeNull();
  later(200);
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(tryAgain).toHaveBeenCalledOnce();
  expect(screen.queryByText('Still getting your library')).toBeNull();
  later(5100);
  expect(screen.getByText('Still getting your library')).toBeTruthy();
});
