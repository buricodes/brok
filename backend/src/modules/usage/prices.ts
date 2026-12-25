import type { ApiUsage } from '../models/types.ts';

interface Price {
  model: RegExp;
  input: number;
  output: number;
  cacheRead: number;
}

const CACHE_WRITE = 1.25;
const TOKENS_PRICED = 1e6;
const PRICES: Price[] = [
  { model: /fable-5-2|mythos-5-2/, input: 8, output: 40, cacheRead: 0.2 },
  { model: /fable|mythos/, input: 10, output: 50, cacheRead: 1 },
  { model: /opus-5-[56]/, input: 4, output: 20, cacheRead: 0.2 },
  { model: /opus-(5|4)/, input: 5, output: 25, cacheRead: 0.5 },
  { model: /sonnet-5/, input: 2, output: 10, cacheRead: 0.1 },
  { model: /sonnet/, input: 3, output: 15, cacheRead: 0.3 },
  { model: /haiku-5/, input: 0.1, output: 0.5, cacheRead: 0.01 },
  { model: /haiku/, input: 1, output: 5, cacheRead: 0.1 },
];

export function priceUsd(model = '', used: ApiUsage = {}) {
  const price = PRICES.find(each => each.model.test(model));
  if (!price) return 0;
  const cost =
    (used.input_tokens || 0) * price.input +
    (used.cache_creation_input_tokens || 0) * price.input * CACHE_WRITE +
    (used.cache_read_input_tokens || 0) * price.cacheRead +
    (used.output_tokens || 0) * price.output;
  return cost / TOKENS_PRICED;
}
