import { useQuery, useQueryClient } from '@tanstack/react-query';
import { briefSchema, inboxBotsSchema, inboxSchema, type Inbox, type InboxItem } from '@shared/inbox.ts';
import { getFromBrok, postToBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';

const INBOX = ['inbox'];
const LOOK_AGAIN_MS = 5000;

export function useInbox() {
  const inbox = useQuery({
    queryKey: INBOX,
    queryFn: () => getFromBrok('/brok/inbox', inboxSchema),
    refetchInterval: LOOK_AGAIN_MS,
    refetchIntervalInBackground: true,
  });
  const bots = useQuery({
    queryKey: ['inbox-bots'],
    queryFn: () => getFromBrok('/brok/bots', inboxBotsSchema),
    refetchInterval: ({ state }) => (state.data?.bots.length ? false : LOOK_AGAIN_MS),
    refetchIntervalInBackground: true,
  });
  return { inbox: inbox.data, isLoaded: inbox.isFetchedAfterMount, team: bots.data };
}

const tell = (address: string, input: object = {}) =>
  postToBrok(address, input, doneSchema).catch(() => undefined);

export function useInboxChanges() {
  const queries = useQueryClient();
  const show = (change: (items: InboxItem[]) => InboxItem[]) =>
    queries.setQueryData<Inbox>(INBOX, inbox => inbox && { ...inbox, items: change(inbox.items) });
  const showOne = (id: string, change: Partial<InboxItem>) =>
    show(items => items.map(item => (item.id === id ? { ...item, ...change } : item)));
  const reload = () => queries.refetchQueries({ queryKey: INBOX });

  return {
    markOpened(id: string) {
      showOne(id, { read: true });
      void tell('/brok/inbox/read', { id });
    },
    async setRead(id: string, read: boolean) {
      await tell('/brok/inbox/read', { id, unread: !read });
      showOne(id, { read });
    },
    async readAll() {
      await tell('/brok/inbox/read');
      show(items => items.map(item => ({ ...item, read: true })));
    },
    remove: (id: string) => tell('/brok/inbox/remove', { id }),
    forget: (id: string) => show(items => items.filter(item => item.id !== id)),
    async judge(id: string, verdict: 'more' | 'less') {
      await tell('/brok/inbox/feedback', { id, verdict });
      showOne(id, verdict === 'less' ? { verdict, read: true } : { verdict });
    },
    markWanted: (id: string) => void tell('/brok/inbox/feedback', { id, verdict: 'more' }),
    async makeBrief() {
      const brief = await postToBrok('/brok/brief/now', {}, briefSchema).catch(() => undefined);
      await reload();
      return brief?.id ?? undefined;
    },
    async answerApproval(requestId: string, resolution: number) {
      const answer = { requestId, groupRequestIds: [], resolution };
      await tell('/rpc/BotService/ResolveAutoReviewApproval', answer);
      await reload();
    },
    async answerMemory(id: string, keep: boolean) {
      await tell('/brok/memory', { id, keep });
      await reload();
    },
  };
}
export type InboxChanges = ReturnType<typeof useInboxChanges>;
