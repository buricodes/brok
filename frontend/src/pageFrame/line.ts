import type { FromBrok } from './types.ts';

type Message = { type: string } & Record<string, unknown>;

const waiting: Message[] = [];
let port: MessagePort | null = null;

export function say(type: string, more: Record<string, unknown> = {}) {
  const message = { type, ...more };
  if (port) port.postMessage(message);
  else waiting.push(message);
}

export function sayFailure(reason: unknown) {
  const { stack, message } = (reason ?? {}) as Partial<Error>;
  const text = String(stack || message || reason).slice(0, 600);
  console.error(text);
  say('error', { text });
}

export function listenToBrok(key: string, hear: (message: FromBrok) => void) {
  addEventListener('message', ({ source, data, ports: [given] }) => {
    if (port || source !== parent || data?.brok !== key || !given) return;
    port = given;
    given.onmessage = event => hear(event.data);
    waiting.splice(0).forEach(message => given.postMessage(message));
  });
}
