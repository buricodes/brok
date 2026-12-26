import { useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { appsSchema, type Apps } from '@shared/apps.ts';
import { callBrok } from '@/lib/api.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';
import { useStore } from '@/lib/Store.ts';
import type { Desk } from '../Desk.ts';
import { mentionsFrom, usersOf, type AppMention, type Mate } from './mentions.ts';

const APPS = ['apps'];
const LOOK_AGAIN_MS = 3000;

export function useMentions({ mentions, tools }: Desk, bot: Mate, team: Mate[]) {
  const queries = useQueryClient();
  const isOpen = useStore(mentions).asked !== null;
  const { data: apps } = useQuery({
    queryKey: APPS,
    queryFn: () => callBrok('apps', {}, appsSchema),
    enabled: isOpen,
    refetchInterval: ({ state }) => (state.data?.apps.some(app => app.wait) ? LOOK_AGAIN_MS : false),
    refetchIntervalInBackground: true,
  });
  const everything = useMemo(() => mentionsFrom(apps, team, bot), [apps, team, bot]);

  useEffect(() => {
    async function join({ id, bots, isSignedIn }: AppMention) {
      const users = usersOf(bot);
      try {
        if (!isSignedIn) return await connect(id, users);
        await callBrok('app-bots', { id, bots: [...new Set([...bots, ...users])] }, doneSchema);
      } catch (problem) {
        tools.onNote(wordsOf(problem));
      }
      await queries.invalidateQueries({ queryKey: APPS });
    }
    const connect = async (id: string, bots: string[]) =>
      queries.setQueryData<Apps>(APPS, await callBrok('app-connect', { id, bots }, appsSchema));
    mentions.know(everything, app => void join(app));
  }, [mentions, everything, bot, tools, queries]);
}
