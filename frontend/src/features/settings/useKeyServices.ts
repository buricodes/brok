import { useQuery } from '@tanstack/react-query';
import { keysSchema } from '@shared/keys.ts';
import { callBrok } from '@/lib/api.ts';

export const KEYS = ['keys'];

export const useKeys = () => useQuery({ queryKey: KEYS, queryFn: () => callBrok('keys', {}, keysSchema) });
