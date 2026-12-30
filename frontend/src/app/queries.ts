import { QueryClient } from '@tanstack/react-query';

const KEPT_MS = 12 * 60 * 60_000;

export const queries = new QueryClient({
  defaultOptions: {
    queries: { networkMode: 'always', retry: false, refetchOnWindowFocus: false, gcTime: KEPT_MS },
    mutations: { networkMode: 'always' },
  },
});

export const refresh = (name: string) => queries.invalidateQueries({ queryKey: [name] });
