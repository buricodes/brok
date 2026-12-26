import type { Tab } from '../../logins/index.ts';

interface Received {
  body: string | null | undefined;
}
interface NetworkEvent {
  requestId: string;
  request: { method: string; url: string };
}

export const CREATE_POST = /\/(CreateTweet|CreateNoteTweet)(\?|$)/;

export function recordAnswers(tab: Tab, wanted: RegExp) {
  const requests: string[] = [];
  const bodies = new Map<string, string | null>();
  tab.onEvent = (method, event: NetworkEvent) => {
    if (method === 'Network.requestWillBeSent') {
      if (event.request.method === 'POST' && wanted.test(event.request.url)) requests.push(event.requestId);
      return;
    }
    if (!requests.includes(event.requestId)) return;
    if (method === 'Network.loadingFailed') bodies.set(event.requestId, null);
    if (method === 'Network.loadingFinished')
      (
        tab.send('Network.getResponseBody', { requestId: event.requestId }) as Promise<{
          body: string;
          base64Encoded: boolean;
        }>
      ).then(
        ({ body, base64Encoded }) =>
          bodies.set(event.requestId, base64Encoded ? Buffer.from(body, 'base64').toString() : body),
        () => bodies.set(event.requestId, null),
      );
  };
  return {
    started: () => requests.length,
    answer: (index: number): Received | null =>
      bodies.has(requests[index]!) ? { body: bodies.get(requests[index]!) } : null,
  };
}

export type Answers = ReturnType<typeof recordAnswers>;
