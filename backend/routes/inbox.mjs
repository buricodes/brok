import * as Attention from '../attention.mjs';
import * as Brief from '../brief.mjs';
import * as Ideas from '../ideas.mjs';
import * as Inbox from '../inbox.mjs';
import * as Memory from '../memory.mjs';
import { OK, page } from './reply.mjs';

const waiting = () => [...Attention.listPending(), ...Memory.pendingItems()];

export const open = {
  '/brok/inbox-page': page('inbox.html', { 'cache-control': 'no-store' }),
  '/brok/inbox': () => ({ items: Inbox.list(), needs: waiting() }),
  '/brok/pending': () => ({ pending: waiting() }),
};

export const posts = {
  '/brok/inbox/read': ({ input }) => {
    Inbox.markRead(input.id, !!input.unread);
    if (input.id && !input.unread) Inbox.feedback(input.id, 'opened');
    return OK;
  },
  '/brok/inbox/feedback': ({ input }) => ({
    ok: !!Inbox.feedback(input.id, input.verdict === 'less' ? 'less' : 'more'),
  }),
  '/brok/inbox/remove': ({ input }) => {
    Inbox.remove(input.id);
    return OK;
  },
  '/brok/inbox/clear': ({ input }) => {
    Inbox.clear(input.section);
    return OK;
  },
  '/brok/brief/now': () => Brief.make(),
  '/brok/ideas/now': () => Ideas.make(),
};
