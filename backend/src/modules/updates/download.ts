import fs from 'node:fs';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream } from 'node:stream/web';
import { setTimeout as pause } from 'node:timers/promises';
import { UpdateTrouble } from './types.ts';

const TRY_AGAIN_MS = 5000;
const SILENT_MS = 30_000;
const PARTIAL = 206;
const NOTHING_LEFT = 416;

export interface DownloadNews {
  done: number;
  total: number | null;
}

interface Listeners {
  onProgress: (news: DownloadNews) => void;
  onLost: () => void;
}

const sizeOf = (file: string) => fs.statSync(file, { throwIfNoEntry: false })?.size ?? 0;
const isFull = (error: unknown) => (error as NodeJS.ErrnoException).code === 'ENOSPC';

function wholeSize({ status, headers }: Response) {
  if (status !== PARTIAL && status !== NOTHING_LEFT) return Number(headers.get('content-length')) || null;
  return Number(headers.get('content-range')?.split('/')[1]) || null;
}

function silenceWatch() {
  const stop = new AbortController();
  let timer: NodeJS.Timeout;
  const heard = () => {
    clearTimeout(timer);
    timer = setTimeout(() => stop.abort(new Error('Nothing came for a while')), SILENT_MS);
  };
  heard();
  return { signal: stop.signal, heard, end: () => clearTimeout(timer) };
}

function isWhole(file: string, total: number | null) {
  if (!total || sizeOf(file) === total) return true;
  if (sizeOf(file) > total) fs.rmSync(file);
  return false;
}

async function keep(response: Response, file: string, have: number, heard: () => void, listeners: Listeners) {
  const total = wholeSize(response);
  const isRest = response.status === PARTIAL;
  let done = isRest ? have : 0;
  listeners.onProgress({ done, total });
  const count = new Transform({
    transform(piece: Buffer, _encoding, next) {
      heard();
      done += piece.length;
      listeners.onProgress({ done, total });
      next(null, piece);
    },
  });
  const saved = fs.createWriteStream(file, { flags: isRest ? 'a' : 'w' });
  await pipeline(Readable.fromWeb(response.body as ReadableStream), count, saved);
  return isWhole(file, total);
}

async function fetchRest(address: string, file: string, listeners: Listeners) {
  const have = sizeOf(file);
  const { signal, heard, end } = silenceWatch();
  try {
    const headers = { 'accept-encoding': 'identity', ...(have ? { range: `bytes=${have}-` } : {}) };
    const response = await fetch(address, { headers, signal });
    if (response.status === NOTHING_LEFT) {
      if (wholeSize(response) === have) return true;
      fs.rmSync(file);
      return false;
    }
    if (!response.ok || !response.body) throw new UpdateTrouble('stopped');
    return await keep(response, file, have, heard, listeners);
  } finally {
    end();
  }
}

export async function download(address: string, file: string, listeners: Listeners) {
  for (;;) {
    try {
      if (await fetchRest(address, file, listeners)) return;
    } catch (error) {
      if (error instanceof UpdateTrouble) throw error;
      if (isFull(error)) throw new UpdateTrouble('space');
    }
    listeners.onLost();
    await pause(TRY_AGAIN_MS);
  }
}
