import { endAsk, findAsk, patchAsk, type OpenAsk } from './openAsks.ts';
import { onlyBots } from './repository.ts';
import { add, change, forgetRefusals, getLogin } from './savedLogins.ts';
import { useLogin } from './signIn.ts';

interface Reply {
  id?: unknown;
  act?: unknown;
  pick?: unknown;
  user?: unknown;
  pass?: unknown;
}

const chosenLogin = ({ site, agentId }: OpenAsk, { user, pass, pick }: Reply) =>
  pass ? add({ site, user, pass, bots: [agentId] }) : getLogin(String(pick));

export async function reply(given: Reply) {
  const open = findAsk(String(given.id));
  if (!open) throw new Error('This request is no longer open.');
  if (given.act === 'no')
    return endAsk(
      open,
      'no',
      `The user does not want you to sign in at ${open.site} now. Do not ask again for this job and do not look for another way in. Say in one short line how you carry on without it.`,
    );
  if (open.ask.status === 'typing') return;
  if (given.act !== 'go' && given.act !== 'always') return;
  const login = chosenLogin(open, given);
  if (login.site !== open.site) throw new Error('That login belongs to another website.');
  if (given.act === 'always') {
    change(login, { bots: onlyBots([...login.bots, open.agentId]), ask: false });
    patchAsk(open, { always: true });
  }
  forgetRefusals(login.id);
  useLogin(open, login).catch((error: Error) => patchAsk(open, { status: 'ask', fault: error.message }));
}
