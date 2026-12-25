import { postToBrok } from '../brok/index.ts';
import type { Offer, SentItem } from './types.ts';

const WAIT_MS = 20_000;

async function post<Answer>(route: string, body: object): Promise<Answer> {
  const response = await postToBrok(route, body, WAIT_MS);
  const answer = await response.json();
  if (!response.ok || answer.error) throw new Error(answer.error || 'Brok did not answer');
  return answer;
}

export const askForOffer = (item: SentItem) => post<Offer>('/brok/send/offer', item);
export const sendToBot = (order: { id: unknown; botId: string; words?: unknown }) =>
  post<{ messageId?: unknown; busy?: unknown }>('/brok/send', order);
export const noteOpened = (messageId: unknown) => post<object>('/brok/send/opened', { messageId });

export const inPlainWords = (problem: string) =>
  /fetch failed|aborted|timeout/i.test(problem)
    ? 'Brok is not answering right now. Try again in a moment.'
    : problem;
