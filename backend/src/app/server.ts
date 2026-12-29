import http from 'node:http';
import http2 from 'node:http2';
import net from 'node:net';
import type { Socket } from 'node:net';
import { Duplex } from 'node:stream';
import { addressOf } from '../lib/address.ts';
import { fromBrok } from '../lib/guard.ts';
import * as Meetings from '../modules/meetings/index.ts';
import { Deepgram as Dictation } from '../modules/voice/index.ts';
import { onRequest } from './requests.ts';

const HTTP2_START = 'PRI';

const plain = http.createServer(onRequest);
plain.on('upgrade', async (req, socket, head) => {
  const address = addressOf(req);
  if (!address || !fromBrok(req)) return socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
  const feature = address.pathname.startsWith('/brok/meet-live') ? Meetings : Dictation;
  try {
    await feature.upgrade(req, socket as Socket, head);
  } catch {
    socket.destroy();
  }
});
const streaming = http2.createServer({}, onRequest as unknown as Parameters<typeof http2.createServer>[1]);

function replay(socket: Socket, first: Buffer) {
  const copy = new Duplex({
    read() {
      socket.resume();
    },
    write(chunk, _encoding, done) {
      socket.write(chunk, done);
    },
    final(done) {
      socket.end();
      done();
    },
    destroy(error, done) {
      socket.destroy(error ?? undefined);
      done(error);
    },
  });
  copy.push(first);
  socket.on('data', chunk => {
    if (!copy.push(chunk)) socket.pause();
  });
  socket.on('end', () => copy.push(null));
  socket.on('error', error => copy.destroy(error));
  socket.on('close', () => copy.destroy());
  return copy;
}

export const server = net.createServer(socket => {
  socket.on('error', () => socket.destroy());
  socket.once('data', (first: Buffer) => {
    if (first.subarray(0, HTTP2_START.length).toString() === HTTP2_START) {
      streaming.emit('connection', replay(socket, first));
      return;
    }
    socket.pause();
    socket.unshift(first);
    plain.emit('connection', socket);
    socket.resume();
  });
});
