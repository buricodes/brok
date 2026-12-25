import http from 'node:http';
import https from 'node:https';

const REAL = 'api.deepgram.com';
const [host, port] = process.env.FAKE_DEEPGRAM.split(':');
const isReal = options => options?.host === REAL;
const toHere = options => ({ ...options, host, port, agent: undefined });

for (const name of ['request', 'get']) {
  const real = https[name];
  https[name] = (options, ...rest) =>
    isReal(options) ? http[name](toHere(options), ...rest) : real(options, ...rest);
}
const RealWebSocket = globalThis.WebSocket;
globalThis.WebSocket = class extends RealWebSocket {
  constructor(address, protocols) {
    super(String(address).replace(`wss://${REAL}`, `ws://${host}:${port}`), protocols);
  }
};
const realFetch = globalThis.fetch;
globalThis.fetch = (address, ...rest) => {
  if (String(address).includes(REAL)) throw new Error('A test tried to reach the real Deepgram');
  return realFetch(address, ...rest);
};
