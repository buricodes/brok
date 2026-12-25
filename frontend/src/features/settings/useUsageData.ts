import { useQuery } from '@tanstack/react-query';
import { weekSchema, workSchema } from '@shared/usage.ts';
import { callBrok, getFromBrok } from '@/lib/api.ts';

const LONGEST_PERIOD = 90;

export const useWeek = () =>
  useQuery({ queryKey: ['week'], queryFn: () => callBrok('usage-week', {}, weekSchema) });

export const useWork = () =>
  useQuery({
    queryKey: ['work'],
    queryFn: () => getFromBrok(`/brok/usage-data?days=${LONGEST_PERIOD}`, workSchema),
  });
