import * as Approvals from '../approvals/index.ts';
import { Ideas } from '../inbox/daily/index.ts';
import * as Inbox from '../inbox/index.ts';
import * as MacControl from '../mac/index.ts';
import { mascotGet, mascotPost } from '../../lib/notchLink.ts';
import * as Mcp from '../tools/index.ts';
import * as Notch from './notch.ts';
import * as Routines from '../routines/index.ts';
import { OK } from '../../lib/reply.ts';

const ALLOW_ONCE = 1;

interface Posted<Input> {
  input: Input;
}

export const open = {
  '/brok/notch': () => Notch.state(),
  '/brok/alerts': ({ query }: { query: URLSearchParams }) => ({
    alerts: Mcp.recentAlerts(query.get('after')),
    unread: Inbox.unread(),
  }),
  '/brok/permissions': async () => {
    try {
      return await (await mascotGet('/permissions')).json();
    } catch (error) {
      return { error: (error as Error).message };
    }
  },
};

export const posts = {
  '/brok/permissions/open': async ({ input }: Posted<{ kind?: unknown }>) => {
    const kind = encodeURIComponent(String(input.kind || ''));
    await mascotPost(`/permissions/open?kind=${kind}`, {}).catch(() => {});
    return OK;
  },
  '/brok/approve': ({ input }: Posted<{ requestId: string; resolution?: unknown }>) => ({
    ok: Approvals.resolve(input.requestId, Number(input.resolution) || ALLOW_ONCE),
  }),
  '/brok/mac/stop': () => ({ ok: (MacControl.stop as () => boolean)() }),
  '/brok/mac/warm': () => ({ ok: MacControl.warm() }),
  '/brok/mac/early': ({ input }: Posted<{ turn?: unknown; said?: unknown }>) => ({
    ok: MacControl.Early.hear(input),
  }),
  '/brok/mac/short': async ({ input }: Posted<{ said?: unknown }>) => ({
    ok: await MacControl.runShort(input.said),
  }),
  '/brok/mac/early/drop': ({ input }: Posted<{ turn?: unknown }>) => ({
    ok: MacControl.Early.drop(input.turn),
  }),
  '/brok/card/state': ({ input }: Posted<{ id: string; gone?: boolean; done?: boolean[] }>) => ({
    ok: MacControl.cardState(input as Required<typeof input>),
  }),
  '/brok/wake': () => {
    Ideas.maybe();
    return { started: Routines.wake() };
  },
  '/brok/routines/schedule': ({ input }: Posted<{ id: string; schedule?: unknown }>) => {
    const routine = Routines.update(input.id, { schedule: String(input.schedule || '') || undefined });
    return { schedule: routine.schedule, when: routine.triggerDescription };
  },
};
