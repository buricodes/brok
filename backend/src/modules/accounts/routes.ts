import { OK } from '../../lib/reply.ts';
import { add, addKey, cancelSignIn, list, remove, rename, select, usage } from './accounts.ts';

interface Posted<Input> {
  input: Input;
}

export const open = {
  '/brok/accounts': () => list(),
  '/brok/accounts-usage': () => usage(),
};

export const posts = {
  '/brok/accounts/add': () => ({ id: add() }),
  '/brok/accounts/add-key': async ({ input }: Posted<{ key?: unknown; label?: unknown }>) => ({
    id: await addKey(input.key, input.label),
  }),
  '/brok/accounts/cancel': ({ input }: Posted<{ id: string }>) => {
    cancelSignIn(input.id);
    return OK;
  },
  '/brok/accounts/select': ({ input }: Posted<{ id: string }>) => select(input.id),
  '/brok/accounts/remove': async ({ input }: Posted<{ id: string }>) => {
    await remove(input.id);
    return OK;
  },
  '/brok/accounts/rename': ({ input }: Posted<{ id: string; label?: unknown }>) => {
    rename(input.id, input.label);
    return OK;
  },
};
