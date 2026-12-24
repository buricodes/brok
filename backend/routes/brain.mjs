import * as Brain from '../brain.mjs';
import * as Engine from '../engine.mjs';
import * as Memory from '../memory.mjs';
import { page } from './reply.mjs';

export const open = {
  '/brok/brain-page': page('brain.html', { 'cache-control': 'no-store' }),
  '/brok/brain': () => Brain.graph(),
  '/brok/brain/live': ({ query }) => Brain.live(query.get('since'), Engine.runningIds()),
  '/brok/brain/ask': ({ input }) => Brain.ask(input.q),
};

export const posts = {
  '/brok/memory': ({ input }) => ({
    ok: input.forget ? Memory.forget(input.id) : Memory.resolve(input.id, !!input.keep),
  }),
};
