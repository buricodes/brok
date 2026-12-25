import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { appsSchema } from '@shared/apps.ts';
import type { AskedApp } from '@shared/askCards.ts';
import { callBrok } from '@/lib/api.ts';
import { useKeptState } from '@/lib/useKeptState.ts';
import { keepEndInView } from '../../chatPlace.ts';
import { useAnswer } from '../useAnswer.ts';

const CATALOG = ['apps-to-choose'];
const FOREVER = { staleTime: Infinity, gcTime: Infinity };

async function readCatalog(): Promise<AskedApp[]> {
  const { catalog, apps } = await callBrok('apps', {}, appsSchema);
  const isConnected = (id: string) => apps.some(app => app.id === id && app.state === 'in');
  return catalog.map(({ id, name }) => ({ id, name, has: isConnected(id) }));
}

export function useAppChoice(rowId: string, options: AskedApp[]) {
  const queries = useQueryClient();
  const { answer } = useAnswer();
  const [wantsAll, setWantsAll] = useKeptState(`all-apps-${rowId}`, false);
  const [catalog, setCatalog] = useState(() => queries.getQueryData<AskedApp[]>(CATALOG));
  const showsAll = wantsAll && !!catalog;

  const showAll = () =>
    answer('all', async () => {
      const read = await queries.fetchQuery({ queryKey: CATALOG, queryFn: readCatalog, ...FOREVER });
      keepEndInView(() => {
        setCatalog(read);
        setWantsAll(true);
      });
    });
  return { apps: showsAll ? catalog : options, showsAll, showAll };
}
export type AppChoices = ReturnType<typeof useAppChoice>;
