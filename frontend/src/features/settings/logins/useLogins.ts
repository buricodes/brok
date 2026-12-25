import { useQuery, useQueryClient } from '@tanstack/react-query';
import { loginsSchema, type Login, type Logins } from '@shared/logins.ts';
import { callBrok } from '@/lib/api.ts';
import { wordsOf } from '@/lib/saving.ts';

const LOGINS = ['signins'];

export const useLogins = () =>
  useQuery({ queryKey: LOGINS, queryFn: () => callBrok('signins', {}, loginsSchema) });

export function useLoginChanges(onSaid: (message: string) => void) {
  const queries = useQueryClient();

  const send = async (action: string, input: object) =>
    queries.setQueryData(LOGINS, await callBrok(action, input, loginsSchema));

  const show = (id: string, change: Partial<Login>) =>
    queries.setQueryData<Logins>(
      LOGINS,
      saved =>
        saved && { logins: saved.logins.map(login => (login.id === id ? { ...login, ...change } : login)) },
    );

  async function attempt(action: string, input: object) {
    try {
      await send(action, input);
      return true;
    } catch (problem) {
      onSaid(wordsOf(problem));
      return false;
    }
  }

  return {
    add: (site: string, user: string, pass: string) => send('signin-add', { site, user, pass }),
    remove: (id: string) => attempt('signin-remove', { id }),
    async replacePassword(id: string, pass: string) {
      const isSaved = await attempt('signin-pass', { id, pass });
      if (isSaved) onSaid('The new password is saved.');
      return isSaved;
    },
    askFirst(id: string, ask: boolean) {
      show(id, { ask });
      void attempt('signin-ask', { id, ask });
    },
    allow(id: string, bots: string[]) {
      show(id, { bots });
      void attempt('signin-bots', { id, bots });
    },
  };
}
export type LoginChanges = ReturnType<typeof useLoginChanges>;
