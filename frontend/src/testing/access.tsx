import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { vi } from 'vitest';

export const TEAM = {
  team: [
    { id: 'brok', name: 'Brok', color: 'pink', shape: 'pebble' },
    { id: 'nova', name: 'Nova', color: 'cyan', shape: 'star' },
  ],
  mainBot: 'brok',
};

export interface Sent {
  action: string;
  body: Record<string, unknown>;
}

export function standInForBrok(answer: (sent: Sent) => unknown) {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.stubGlobal('fetch', (address: string, options?: { body: string }) => {
    const action = address.replace('/brok/app/', '');
    return Promise.resolve(Response.json(answer({ action, body: options ? JSON.parse(options.body) : {} })));
  });
}

export function showWithQueries(screen: ReactNode) {
  const queries = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={queries}>{screen}</QueryClientProvider>);
  return queries;
}
