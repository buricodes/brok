import * as Engine from '../engine/index.ts';
import * as Memory from './index.ts';

interface Posted<Input> {
  input: Input;
}
interface MemoryChoice {
  id: string;
  keep?: unknown;
  forget?: unknown;
}

export const open = {
  '/brok/brain': () => Memory.graph(),
  '/brok/brain/live': ({ query }: { query: URLSearchParams }) =>
    Memory.live(query.get('since'), Engine.runningIds()),
  '/brok/brain/ask': ({ input }: Posted<{ q?: unknown }>) => Memory.ask(input.q),
};

export const posts = {
  '/brok/memory': ({ input }: Posted<MemoryChoice>) => ({
    ok: input.forget ? Memory.forget(input.id) : Memory.resolve(input.id, !!input.keep),
  }),
};
