import { Attention } from '../approvals/index.ts';
import { Brief, Ideas } from './daily/index.ts';
import * as Inbox from './index.ts';
import * as Memory from '../memory/index.ts';
import { OK } from '../../lib/reply.ts';

interface Asked<Input> {
  input: Input;
}

const waiting = () => [...Attention.listPending(), ...Memory.pendingItems()];

export const open = {
  '/brok/inbox': () => ({ items: Inbox.list(), needs: waiting() }),
  '/brok/pending': () => ({ pending: waiting() }),
};

export const posts = {
  '/brok/inbox/read': ({ input }: Asked<{ id?: string; unread?: boolean }>) => {
    Inbox.markRead(input.id, !!input.unread);
    if (input.id && !input.unread) Inbox.feedback(input.id, 'opened');
    return OK;
  },
  '/brok/inbox/feedback': ({ input }: Asked<{ id: string; verdict?: string }>) => ({
    ok: !!Inbox.feedback(input.id, input.verdict === 'less' ? 'less' : 'more'),
  }),
  '/brok/inbox/remove': ({ input }: Asked<{ id: string }>) => {
    Inbox.remove(input.id);
    return OK;
  },
  '/brok/inbox/clear': ({ input }: Asked<{ section?: string }>) => {
    Inbox.clear(input.section);
    return OK;
  },
  '/brok/brief/now': () => Brief.make(),
  '/brok/ideas/now': () => Ideas.make(),
};
