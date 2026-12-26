import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type SocketClient } from 'ws';
import * as Guard from '../../../lib/guard.ts';
import { now } from '../../../lib/store.ts';
import { BYTES_PER_SAMPLE } from '../audio.ts';
import type { LiveMeeting } from '../types.ts';
import { current } from './current.ts';
import { noteGap, secsOfSound, waitingFrom } from './gaps.ts';
import { dial } from './line.ts';

const MOST_WAITING = 1500;
const REPLACED = 4000;
const LOUDEST = 32_767;
const sockets = new WebSocketServer({ noServer: true });

function mixDown(sound: Buffer<ArrayBuffer>, channels: number) {
  if (channels === 1) return sound;
  const mixed = Buffer.alloc(sound.length / 2);
  for (let from = 0, to = 0; from + 3 < sound.length; from += 4, to += BYTES_PER_SAMPLE) {
    const both = sound.readInt16LE(from) + sound.readInt16LE(from + BYTES_PER_SAMPLE);
    mixed.writeInt16LE(Math.max(-LOUDEST - 1, Math.min(LOUDEST, both)), to);
  }
  return mixed;
}

function keepForLater(live: LiveMeeting, sound: Buffer<ArrayBuffer>) {
  live.waiting.push(sound);
  if (live.waiting.length <= MOST_WAITING) return;
  const from = waitingFrom(live);
  const oldest = live.waiting.shift()!;
  noteGap(live, from, from + secsOfSound(live, oldest.length));
}

function hear(live: LiveMeeting, sound: Buffer<ArrayBuffer>) {
  const { channels, line } = live;
  if (live.paused || live.stopping || sound.length % (BYTES_PER_SAMPLE * channels)) return;
  live.audioAt = now();
  live.recording.write(mixDown(sound, channels));
  live.meeting.secs += secsOfSound(live, sound.length);
  if (line?.readyState === WebSocket.OPEN) line.send(sound);
  else keepForLater(live, sound);
}

function dialAgain(live: LiveMeeting, channels: number) {
  const { line } = live;
  live.line = null;
  noteGap(live, line ? live.heardTo : waitingFrom(live), live.meeting.secs);
  live.unfinished = {};
  live.channels = channels;
  live.waiting = [];
  line?.close();
  dial(live);
}

function connect(live: LiveMeeting, recorder: SocketClient, channels: number) {
  const before = live.recorder;
  live.recorder = recorder;
  before?.close(REPLACED);
  if (live.channels !== channels || !live.line) dialAgain(live, channels);
  recorder.on('message', (sound, isBinary) => {
    if (isBinary && live.recorder === recorder) hear(live, sound);
  });
  recorder.on('error', () => recorder.close());
}

export function listenInside(live: LiveMeeting) {
  dial(live);
  return (sound: Buffer<ArrayBuffer>) => {
    if (current() === live) hear(live, sound);
  };
}

export function upgrade(request: IncomingMessage, socket: Duplex, head: Buffer) {
  const query = new URL(request.url!, 'http://x').searchParams;
  const live = current();
  if (!Guard.fromBrok(request) || !live || live.meeting.id !== query.get('id') || live.stopping) {
    socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
    return;
  }
  const channels = query.get('channels') === '2' ? 2 : 1;
  sockets.handleUpgrade(request, socket, head, recorder => connect(live, recorder, channels));
}
