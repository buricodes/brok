import type { IncomingMessage } from 'node:http';

export function addressOf({ url = '' }: IncomingMessage) {
  const written = url.split('?')[0];
  const address = URL.parse(url, 'http://127.0.0.1');
  return address?.pathname === written ? address : null;
}
