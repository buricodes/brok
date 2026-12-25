import { readPage } from './readPage.ts';
import type { ReadOrder } from './types.ts';

interface Wanted {
  path?: string | null;
  sig?: string | null;
  number?: unknown;
  withParts?: boolean;
  find?: unknown;
}

export function readScript({ path, sig, number, withParts = false, find = '' }: Wanted) {
  const order: ReadOrder = {
    path: path || '',
    sig: sig || '',
    wasNumber: !!number,
    withParts,
    wanted: String(find || '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase(),
  };
  return `(${readPage})(${JSON.stringify(order)})`;
}
