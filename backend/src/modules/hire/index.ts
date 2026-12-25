import { outline, topics } from './match.ts';
import { suggest } from './suggest.ts';
import { lately, notForMe, setIdeas } from './lately.ts';
import * as Team from './team.ts';

const ids = (value: unknown) => (Array.isArray(value) ? value.map(String).slice(0, 20) : []);

export const OPS = {
  'helpers-topics': () => ({ topics: topics() }),
  'helpers-suggest': async (x: { text?: string; picked?: unknown; off?: unknown; think?: boolean }) => {
    const { bots, ask } = await suggest({
      text: x.text,
      picked: ids(x.picked),
      off: ids(x.off),
      think: x.think !== false,
    });
    return { bots: bots.map(bot => ({ ...outline(bot), agentId: Team.agentOf(bot.id)?.id || '' })), ask };
  },
  'helpers-keep': (x: { ids?: unknown; offered?: unknown }) => ({
    added: Team.keep(ids(x.ids), ids(x.offered)),
  }),
  'helpers-add': (x: { id?: string }) => ({ id: Team.add(String(x.id))!.id }),
  'helpers-start': (x: { ids?: unknown }) => ({ bots: Team.start(ids(x.ids)) }),
  'helpers-status': (x: { ids?: unknown }) => ({ bots: Team.status(ids(x.ids)) }),
  'helpers-lately': () => lately(),
  'helpers-no': (x: { id?: string }) => {
    notForMe(String(x.id));
    return { ok: true };
  },
  'helpers-ideas': (x: { on?: boolean }) => {
    setIdeas(!!x.on);
    return { ok: true };
  },
};
