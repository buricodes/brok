import { useQuery } from '@tanstack/react-query';
import { limitsSchema, paidSchema } from '@shared/usage.ts';
import { callBrok, getFromBrok } from '@/lib/api.ts';
import { useKeys } from '../useKeyServices.ts';
import { useModels } from '../useModels.ts';

export const LIMITS = ['limits'];
export const PAID = ['paid'];

export const usePaid = () =>
  useQuery({ queryKey: PAID, queryFn: () => callBrok('usage-paid', {}, paidSchema) });

export const useLimits = () =>
  useQuery({ queryKey: LIMITS, queryFn: () => getFromBrok('/brok/bots', limitsSchema) });

export function useHasDeepgramKey() {
  const { data } = useKeys();
  return !!data?.keys.find(key => key.id === 'deepgram')?.last4;
}

export function useNeedsLocalModel() {
  const { data: models } = useModels();
  return !!models && !models.ollama.models.some(model => model.ready);
}
