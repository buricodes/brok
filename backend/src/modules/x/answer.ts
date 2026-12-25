import type { Fault, Reason } from './types.ts';

interface CreatedPost {
  tweet_results?: { result?: { rest_id?: unknown } };
}
interface ServiceAnswer {
  data?: { create_tweet?: CreatedPost; notetweet_create?: CreatedPost };
  errors?: { code?: number; message?: unknown; extensions?: { code?: number } }[];
}
export type Answer = { unsure: true; id?: undefined } | { id: string; unsure?: undefined } | Refused;
export interface Refused extends Fault {
  id?: undefined;
  unsure?: undefined;
}

const GONE = 'The post was deleted, or you may no longer see it.';
const SIGNED_OUT = 32;

const REASONS: { codes: number[]; why: Reason; text: string }[] = [
  { codes: [187], why: 'fail', text: 'X says you already posted these words.' },
  { codes: [186], why: 'long', text: 'X says this is too long for your account.' },
  { codes: [385, 144, 179, 421, 422], why: 'gone', text: GONE },
  { codes: [433, 425], why: 'closed', text: 'The writer of that post no longer lets you reply.' },
];
const CHECKPOINT_CODES = [226, 326, 344, 88, 185, 64, 63];

const cleanMessage = (message: unknown) =>
  String(message || '')
    .replace(/^\w+Error: /, '')
    .slice(0, 200);

export function readAnswer(body: string | null | undefined): Answer {
  let answer: ServiceAnswer | null;
  try {
    answer = JSON.parse(body!);
  } catch {
    return { unsure: true };
  }
  const created = answer?.data?.create_tweet || answer?.data?.notetweet_create;
  const id = created?.tweet_results?.result?.rest_id;
  if (id) return { id: String(id) };

  const error = answer?.errors?.[0];
  if (!error) return { unsure: true };
  const code = error.code || error.extensions?.code;
  const known = REASONS.find(reason => reason.codes.includes(code!));
  if (known) return { why: known.why, text: known.text };
  if (code === SIGNED_OUT) return { why: 'out', text: 'You are signed out of X.' };
  if (CHECKPOINT_CODES.includes(code!))
    return { why: 'check', text: cleanMessage(error.message) || 'X wants to know it is you.' };
  return { why: 'fail', text: cleanMessage(error.message) || 'X refused it.' };
}
