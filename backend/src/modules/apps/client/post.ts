import type { FetchOptions } from '../types.ts';

type NetFault = Error & { cause?: { code?: string; errors?: { code?: string }[] } };

const ANSWER_MS = 150_000;
const TRY_AGAIN_MS = [1500, 4000];
const NEVER_SENT = [
  'ENOTFOUND',
  'EAI_AGAIN',
  'ECONNREFUSED',
  'ENETUNREACH',
  'ENETDOWN',
  'EHOSTUNREACH',
  'EADDRNOTAVAIL',
  'UND_ERR_CONNECT_TIMEOUT',
];
const UNSURE =
  'The connection dropped before it answered, so this may or may not have gone through. Look before doing it again.';

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export const dropped = (isSafe: boolean) =>
  new Error(isSafe ? 'The connection dropped before it answered. Try again.' : UNSURE);

function wasSent({ cause }: NetFault) {
  const code = cause?.code || cause?.errors?.[0]?.code;
  return !NEVER_SENT.includes(code!);
}

export async function post(url: URL, options: FetchOptions, isSafe: boolean) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fetch(url, { ...options, signal: AbortSignal.timeout(ANSWER_MS) });
    } catch (error) {
      const isSent = wasSent(error as NetFault);
      if (isSent && (!isSafe || (error as Error).name === 'TimeoutError')) throw dropped(isSafe);
      if (attempt < TRY_AGAIN_MS.length) await wait(TRY_AGAIN_MS[attempt]!);
      else if (isSent) throw dropped(isSafe);
      else throw new Error('It could not be reached. The internet may be off, nothing was sent.');
    }
  }
}
