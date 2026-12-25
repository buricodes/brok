import { useQuery, useQueryClient } from '@tanstack/react-query';
import { accountsSchema, addedAccountSchema, planMetersSchema } from '@shared/accounts.ts';
import { getFromBrok, postToBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import { useStore } from '@/lib/Store.ts';
import { SignIn } from './SignIn.ts';

const ACCOUNTS = ['accounts'];
const PLAN_METERS = ['plan-meters'];
const signIn = new SignIn();

const readAccounts = () => getFromBrok('/brok/accounts', accountsSchema);
const change = (action: string, input: object) => postToBrok(`/brok/accounts/${action}`, input, doneSchema);

export const useAccounts = () => useQuery({ queryKey: ACCOUNTS, queryFn: readAccounts });

export const usePlanMeters = () =>
  useQuery({
    queryKey: PLAN_METERS,
    queryFn: () => getFromBrok('/brok/accounts-usage', planMetersSchema),
  });

export function useAccountChanges(onSaid: (message: string) => void) {
  const queries = useQueryClient();
  const signingIn = useStore(signIn);
  const reload = () => queries.invalidateQueries({ queryKey: ACCOUNTS });
  return {
    signingIn,
    async add() {
      const { id } = await postToBrok('/brok/accounts/add', {}, addedAccountSchema);
      const isAdded = await signIn.follow(id, () =>
        queries.fetchQuery({ queryKey: ACCOUNTS, queryFn: readAccounts, staleTime: 0 }),
      );
      onSaid(
        isAdded
          ? 'Account added. Choose Use this one to move your Bots to it.'
          : 'Signing in was not finished',
      );
      void queries.invalidateQueries({ queryKey: PLAN_METERS });
    },
    cancel: () => change('cancel', { id: signingIn }),
    async use(id: string) {
      await change('select', { id });
      onSaid('Switched. Your Bots keep their chats.');
      void reload();
    },
    async remove(id: string) {
      await change('remove', { id });
      void reload();
    },
    async rename(id: string, label: string) {
      await change('rename', { id, label: label.trim() });
      await reload();
    },
  };
}
