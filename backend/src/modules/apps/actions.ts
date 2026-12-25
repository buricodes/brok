import { rename, setBots } from './access.ts';
import { reply } from './askUser.ts';
import { cancelJoining, connect, disconnect, reopen } from './connect.ts';
import { overview } from './overview.ts';
import { mainBot } from './repository.ts';
import { rulesOf, setRule } from './rules.ts';
import type { AskReply, ConnectRequest } from './types.ts';

interface Given {
  id?: unknown;
}

async function changeRule(given: Given & { bot?: unknown; tools?: unknown; rule?: unknown }) {
  const id = String(given.id);
  const { tools } = await rulesOf(id);
  const all = tools.map(tool => tool.id);
  const wanted = ([] as unknown[]).concat(given.tools || []);
  setRule(
    id,
    String(given.bot),
    all.filter(tool => wanted.includes(tool)),
    String(given.rule),
    all,
  );
  return rulesOf(id);
}

export const OPS = {
  apps: () => overview(),
  'app-connect': async ({ id, link, bots }: ConnectRequest) => {
    await connect({ id, link, bots: bots || [mainBot()!] });
    return overview();
  },
  'app-another': async ({ id }: Given) => {
    await connect({ id: String(id), another: true, bots: [mainBot()!] });
    return overview();
  },
  'app-name': ({ id, name }: Given & { name?: unknown }) => {
    rename(String(id), name);
    return overview();
  },
  'app-reopen': ({ id }: Given) => reopen(String(id)),
  'app-cancel': ({ id }: Given) => {
    cancelJoining(String(id));
    return overview();
  },
  'app-bots': ({ id, bots }: Given & { bots?: string[] }) => {
    setBots(String(id), bots || []);
    return overview();
  },
  'app-remove': ({ id }: Given) => {
    disconnect(String(id));
    return overview();
  },
  'app-reply': (given: AskReply) => reply(given),
  'app-rules': ({ id }: Given) => rulesOf(String(id)),
  'app-rule': changeRule,
};
