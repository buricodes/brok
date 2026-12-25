import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { overviewSchema, type Routine } from '@shared/routines.ts';
import { watchesSchema, type Watch } from '@shared/watches.ts';
import { callBrok } from '@/lib/api.ts';

export interface RoutinesData {
  watches: Watch[];
  routines: Routine[];
}

const NOTHING: RoutinesData = { watches: [], routines: [] };

async function load(agentId: string): Promise<RoutinesData> {
  const [{ list }, { routines }] = await Promise.all([
    callBrok('watches', { agentId }, watchesSchema),
    callBrok('overview', {}, overviewSchema).catch(() => ({ routines: [] })),
  ]);
  return {
    watches: list,
    routines: agentId ? routines.filter(routine => routine.agentId === agentId) : routines,
  };
}

export function useRoutinesData(agentId: string) {
  const queries = useQueryClient();
  const queryKey = ['routines', agentId];
  const { data, error, isFetched, refetch } = useQuery({
    queryKey,
    queryFn: () => load(agentId),
    placeholderData: keepPreviousData,
    staleTime: 0,
    gcTime: 0,
  });

  function changeWatches(change: (watches: Watch[]) => Watch[]) {
    queries.setQueryData<RoutinesData>(
      queryKey,
      saved => saved && { ...saved, watches: change(saved.watches) },
    );
  }

  return {
    ...(data ?? NOTHING),
    problem: data ? '' : (error?.message ?? ''),
    isShown: isFetched || !!data,
    reload: refetch,
    putWatch: (watch: Watch) =>
      changeWatches(watches => watches.map(other => (other.id === watch.id ? watch : other))),
    dropWatch: (id: string) => changeWatches(watches => watches.filter(watch => watch.id !== id)),
  };
}
export type RoutinesPageData = ReturnType<typeof useRoutinesData>;
