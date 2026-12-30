import { useQueryClient, type Query } from '@tanstack/react-query';

const EMPTY = { type: 'active', predicate: (query: Query) => query.state.data === undefined } as const;

export function useTryAgain() {
  const queries = useQueryClient();
  return async () => {
    await queries.cancelQueries(EMPTY);
    await queries.refetchQueries(EMPTY);
  };
}
