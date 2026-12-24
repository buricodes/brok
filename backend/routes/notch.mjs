import * as Approvals from '../approvals.mjs';
import * as Ideas from '../ideas.mjs';
import * as Inbox from '../inbox.mjs';
import * as MacControl from '../mac.mjs';
import { mascotGet, mascotPost } from '../mascotlink.mjs';
import * as Mcp from '../mcp.mjs';
import * as Notch from '../notch.mjs';
import * as Routines from '../routines.mjs';
import { OK } from './reply.mjs';

const ALLOW_ONCE = 1;

export const open = {
  '/brok/notch': () => Notch.state(),
  '/brok/alerts': ({ query }) => ({ alerts: Mcp.recentAlerts(query.get('after')), unread: Inbox.unread() }),
  '/brok/permissions': async () => {
    try {
      return await (await mascotGet('/permissions')).json();
    } catch (error) {
      return { error: error.message };
    }
  },
};

export const posts = {
  '/brok/permissions/open': async ({ input }) => {
    const kind = encodeURIComponent(String(input.kind || ''));
    await mascotPost(`/permissions/open?kind=${kind}`, {}).catch(() => {});
    return OK;
  },
  '/brok/approve': ({ input }) => ({
    ok: Approvals.resolve(input.requestId, Number(input.resolution) || ALLOW_ONCE),
  }),
  '/brok/mac/stop': () => ({ ok: MacControl.stop() }),
  '/brok/mac/warm': () => ({ ok: MacControl.warm() }),
  '/brok/card/state': ({ input }) => ({ ok: MacControl.cardState(input) }),
  '/brok/wake': () => {
    Ideas.maybe();
    return { started: Routines.wake() };
  },
  '/brok/routines/schedule': ({ input }) => {
    const routine = Routines.update(input.id, { schedule: String(input.schedule || '') || undefined });
    return { schedule: routine.schedule, when: routine.triggerDescription };
  },
};
