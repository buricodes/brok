import { queryOptions, useQuery } from '@tanstack/react-query';
import { pagesSchema } from '@shared/pages.ts';
import { callBrok } from './api.ts';

export const pagesQuery = queryOptions({
  queryKey: ['pages'],
  queryFn: () => callBrok('pages', {}, pagesSchema),
  staleTime: Infinity,
});

export const usePages = () => useQuery(pagesQuery);
