import type { Tab } from '../../logins/index.ts';

interface Received {
  body: string | null | undefined;
  status: number;
}
interface NetworkEvent {
  requestId: string;
  request: { method: string; url: string };
  response: { status: number };
}

export const CREATE_POST = /\/(CreateTweet|CreateNoteTweet)(\?|$)/;

export function recordAnswers(tab: Tab, wanted: RegExp) {
  const requests: string[] = [];
  const statuses = new Map<string, number>();
  const bodies = new Map<string, string | null>();
  tab.onEvent = (method, event: NetworkEvent) => {
    if (method === 'Network.requestWillBeSent') {
      if (event.request.method === 'POST' && wanted.test(event.request.url)) requests.push(event.requestId);
      return;
    }
    if (!requests.includes(event.requestId)) return;
    if (method === 'Network.responseReceived') statuses.set(event.requestId, event.response.status);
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
    answer(index: number): Received | null {
      const id = requests[index];
      if (!id || !bodies.has(id)) return null;
      return { body: bodies.get(id), status: statuses.get(id) ?? 0 };
    },
  };
}

export type Answers = ReturnType<typeof recordAnswers>;
