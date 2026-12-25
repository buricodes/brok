import { db } from '../../../lib/store.ts';
import * as Transcript from '../../../lib/transcript.ts';
import * as Computers from '../../../modules/computers/index.ts';
import * as Engine from '../../../modules/engine/index.ts';
import type { ForBot } from '../../calls/service.ts';

const TOLD =
  'the user gave you a fresh computer. Open pages, downloads and programs you had put on it are gone, and you may have to sign in to some sites again. Your own folder, memories, skills and the Library are as before.';

async function renew(x: { agentId?: unknown; alone?: unknown }) {
  const id = String(x.agentId || '');
  if (Transcript.isLive(id))
    throw new Error(`${db.agents[id]?.name || 'This Bot'} is working. Stop the job first, then start fresh.`);
  await Computers.renew(id, {
    alone: !!x.alone,
    onStep: step => Transcript.emitStateChanged(id, ['box:' + step]),
  });
  Engine.tellQuietly(id, TOLD);
}

export const COMPUTER = {
  box: ({ agentId, wake }: ForBot & { wake?: unknown }) => Computers.status(agentId, !!wake),
  'box-hold': ({ agentId }: ForBot) => {
    Computers.hold(agentId);
    return {};
  },
  'box-plan': (x: { agentId?: unknown }) => Computers.plan(String(x.agentId || '')),
  'box-renew': renew,
};
