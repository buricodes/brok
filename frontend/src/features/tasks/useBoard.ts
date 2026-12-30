import { useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { boardSchema, type Board } from '@shared/tasks.ts';
import { callBrok } from '@/lib/api.ts';
import { wait } from '@/lib/wait.ts';

const BOARD = ['tasks'];
const AFTER_A_PROBLEM = 400;

interface BoardListeners {
  beforeChange: (old: Board, next: Board) => Promise<void>;
}

export function useBoard({ beforeChange }: BoardListeners) {
  const queries = useQueryClient();
  const asking = useRef<Promise<void> | null>(null);
  const isAskedAgain = useRef(false);
  const { data: board, refetch } = useQuery({
    queryKey: BOARD,
    enabled: false,
    queryFn: async () => {
      const next = await callBrok('board', {}, boardSchema);
      const old = queries.getQueryData<Board>(BOARD);
      if (old) await beforeChange(old, next);
      return next;
    },
  });

  async function askUntilSettled() {
    do {
      isAskedAgain.current = false;
      const { isError } = await refetch();
      await wait(isError ? AFTER_A_PROBLEM : 0);
    } while (isAskedAgain.current);
  }

  function refresh() {
    if (asking.current) isAskedAgain.current = true;
    asking.current ??= askUntilSettled().finally(() => (asking.current = null));
    return asking.current;
  }

  async function tryAgain() {
    await queries.cancelQueries({ queryKey: BOARD });
    await refresh();
  }

  return { board, refresh, tryAgain };
}
