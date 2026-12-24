import * as Send from '../send/index.mjs';

export const open = {};
export const posts = {
  '/brok/send/offer': ({ input }) => Send.offer(input),
  '/brok/send': ({ input }) => Send.send(input),
  '/brok/send/opened': ({ input }) => Send.opened(input),
};
