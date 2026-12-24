import { outline, topics } from './match.mjs';
import { suggest } from './suggest.mjs';
import { lately, notForMe, setIdeas } from './lately.mjs';
import * as Team from './team.mjs';

const ids = value => (Array.isArray(value) ? value.map(String).slice(0, 20) : []);

export const OPS = {
  'helpers-topics': () => ({ topics: topics() }),
  'helpers-suggest': async x => {
    const { bots, ask } = await suggest({
      text: x.text,
      picked: ids(x.picked),
      off: ids(x.off),
      think: x.think !== false,
    });
    return { bots: bots.map(bot => ({ ...outline(bot), agentId: Team.agentOf(bot.id)?.id || '' })), ask };
  },
  'helpers-keep': x => ({ added: Team.keep(ids(x.ids), ids(x.offered)) }),
  'helpers-add': x => ({ id: Team.add(String(x.id)).id }),
  'helpers-start': x => ({ bots: Team.start(ids(x.ids)) }),
  'helpers-status': x => ({ bots: Team.status(ids(x.ids)) }),
  'helpers-lately': () => lately(),
  'helpers-no': x => {
    notForMe(String(x.id));
    return { ok: true };
  },
  'helpers-ideas': x => {
    setIdeas(!!x.on);
    return { ok: true };
  },
};
