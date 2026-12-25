import { useEffect, useEffectEvent, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { readyBotsSchema, type ReadyBots } from '@shared/botFile.ts';
import { addedBotSchema } from '@shared/helpers.ts';
import { callBrok } from '@/lib/api.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';

const READY = ['ready-bots'];

export function useReadyBots(onTeamChanged: () => Promise<unknown>, onSaid: (message: string) => void) {
  const queries = useQueryClient();
  const { data, error } = useQuery({
    queryKey: READY,
    queryFn: () => callBrok('ready', {}, readyBotsSchema),
    gcTime: Infinity,
  });
  const [added, setAdded] = useState<Record<string, string>>({});
  const [isAdding, setIsAdding] = useState(false);

  const tell = useEffectEvent((problem: unknown) => onSaid(wordsOf(problem)));
  useEffect(() => {
    if (error) tell(error);
  }, [error]);

  const attempt = (work: () => Promise<void>) => work().catch((problem: unknown) => onSaid(wordsOf(problem)));

  return {
    list: data?.list,
    added,
    isAdding,
    add(id: string) {
      setIsAdding(true);
      void attempt(async () => {
        const bot = await callBrok('ready-add', { id }, addedBotSchema);
        await onTeamChanged();
        setAdded(team => ({ ...team, [id]: bot.id }));
      }).then(() => setIsAdding(false));
    },
    undo(id: string) {
      void attempt(async () => {
        await callBrok('ready-undo', { id: added[id] }, doneSchema);
        queries.setQueryData<ReadyBots>(
          READY,
          ready => ready && { list: ready.list.map(bot => (bot.id === id ? { ...bot, have: '' } : bot)) },
        );
        await onTeamChanged();
        setAdded(team => Object.fromEntries(Object.entries(team).filter(([bot]) => bot !== id)));
      });
    },
  };
}
