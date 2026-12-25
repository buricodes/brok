import { useQuery } from '@tanstack/react-query';
import { modelsSchema } from '@shared/models.ts';
import { callBrok } from '@/lib/api.ts';

export const MODELS = ['models'];
const FOLLOW_MS = 1000;

export const useModels = () =>
  useQuery({
    queryKey: MODELS,
    queryFn: () => callBrok('models', {}, modelsSchema),
    refetchInterval: ({ state }) => {
      const download = state.data?.ollama.pull;
      return download && !download.error ? FOLLOW_MS : false;
    },
  });
