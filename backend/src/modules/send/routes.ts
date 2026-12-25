import * as Send from './index.ts';
import type { GivenItem, SendRequest } from './types.ts';

export const open = {};
export const posts = {
  '/brok/send/offer': ({ input }: { input: GivenItem }) => Send.offer(input),
  '/brok/send': ({ input }: { input: SendRequest }) => Send.send(input),
  '/brok/send/opened': ({ input }: { input: { messageId?: unknown } }) => Send.opened(input),
};
