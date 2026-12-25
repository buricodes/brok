import { answer } from './answer.ts';
import { allow, listBlocked } from './sites.ts';

export const OPS = {
  trick: (given: { id?: string; act?: string }) => answer(given),
  'blocked-sites': () => ({ sites: listBlocked() }),
  'site-allow': ({ host }: { host?: string }) => allow(String(host)),
};
