import * as Accounts from '../accounts.mjs';
import { OK } from './reply.mjs';

export const open = {
  '/brok/accounts': () => Accounts.list(),
  '/brok/accounts-usage': () => Accounts.usage(),
};

export const posts = {
  '/brok/accounts/add': () => ({ id: Accounts.add() }),
  '/brok/accounts/add-key': async ({ input }) => ({ id: await Accounts.addKey(input.key, input.label) }),
  '/brok/accounts/cancel': ({ input }) => {
    Accounts.cancelSignIn(input.id);
    return OK;
  },
  '/brok/accounts/select': ({ input }) => Accounts.select(input.id),
  '/brok/accounts/remove': async ({ input }) => {
    await Accounts.remove(input.id);
    return OK;
  },
  '/brok/accounts/rename': ({ input }) => {
    Accounts.rename(input.id, input.label);
    return OK;
  },
};
