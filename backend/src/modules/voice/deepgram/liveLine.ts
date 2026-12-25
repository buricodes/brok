import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import { type SocketClient, WebSocketServer } from 'ws';
import * as Guard from '../../../lib/guard.ts';
import { enabled, key } from './api.ts';
import { warm } from './connection.ts';

const LIVE = 'wss://api.deepgram.com/v1/listen';
const LAST_WORDS_MS = 1000;
const CONNECTING = 0;
const OPEN = 1;
const CLOSING = 2;

function liveAddress(keyterms: string[]) {
  const query = new URLSearchParams({
    model: 'nova-3',
    encoding: 'linear16',
    sample_rate: '16000',
    channels: '1',
    language: 'en',
    interim_results: 'true',
    smart_format: 'true',
    punctuate: 'true',
  });
  for (const term of keyterms) query.append('keyterm', term);
  return `${LIVE}?${query}`;
}

function closeBoth(client: SocketClient, deepgram: WebSocket) {
  try {
    client.close();
  } catch {}
  try {
    if (deepgram.readyState < CLOSING) deepgram.close();
  } catch {}
}

function passWordsBack(deepgram: WebSocket, client: SocketClient, end: () => void) {
  deepgram.onmessage = ({ data }) => {
    if (client.readyState === OPEN)
      client.send(typeof data === 'string' ? data : Buffer.from(data).toString());
  };
  deepgram.onerror = () => {
    if (client.readyState === OPEN) client.send(JSON.stringify({ type: 'Error' }));
    end();
  };
  deepgram.onclose = end;
}

function passSoundOn(client: SocketClient, deepgram: WebSocket, end: () => void) {
  const waiting: (string | Buffer<ArrayBuffer>)[] = [];
  deepgram.onopen = () => waiting.splice(0).forEach(piece => deepgram.send(piece));
  client.on('message', (data, isBinary) => {
    const piece = isBinary ? data : data.toString();
    if (deepgram.readyState === OPEN) deepgram.send(piece);
    else if (deepgram.readyState === CONNECTING) waiting.push(piece);
  });
  client.on('close', () => {
    if (deepgram.readyState === OPEN) deepgram.send(JSON.stringify({ type: 'CloseStream' }));
    setTimeout(end, LAST_WORDS_MS);
  });
  client.on('error', end);
}

function relay(client: SocketClient, keyterms: string[]) {
  const deepgram = new WebSocket(liveAddress(keyterms), ['token', key()!]);
  deepgram.binaryType = 'arraybuffer';
  const end = () => closeBoth(client, deepgram);
  passWordsBack(deepgram, client, end);
  passSoundOn(client, deepgram, end);
}

const clients = new WebSocketServer({ noServer: true });

export async function upgrade(request: IncomingMessage, socket: Duplex, head: Buffer) {
  const url = new URL(request.url!, 'http://x');
  if (url.pathname !== '/brok/stt-live' || !Guard.fromBrok(request) || !enabled()) {
    socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
    return;
  }
  warm();
  const keyterms = (await import('../vocabulary.ts')).terms(url.searchParams.get('agent') || '');
  clients.handleUpgrade(request, socket, head, client => relay(client, keyterms));
}
