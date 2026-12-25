import { onlyBots } from './repository.ts';
import { reply } from './reply.ts';
import { add, change, changePassword, getLogin, remove, state, type GivenLogin } from './savedLogins.ts';

interface Given {
  id?: unknown;
}

export const OPS = {
  signins: () => state(),
  'signin-add': (given: GivenLogin) => {
    add({ ...given, bots: given.bots || [] });
    return state();
  },
  'signin-remove': ({ id }: Given) => {
    remove(String(id));
    return state();
  },
  'signin-bots': ({ id, bots }: Given & { bots?: string[] }) => {
    change(getLogin(String(id)), { bots: onlyBots(bots) });
    return state();
  },
  'signin-ask': ({ id, ask }: Given & { ask?: unknown }) => {
    change(getLogin(String(id)), { ask: !!ask });
    return state();
  },
  'signin-pass': ({ id, pass }: Given & { pass?: unknown }) => {
    changePassword(String(id), pass);
    return state();
  },
  'signin-reply': reply,
};
