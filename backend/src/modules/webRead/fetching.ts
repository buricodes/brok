import http from 'node:http';
import https from 'node:https';
import zlib from 'node:zlib';
import { clean, lookupPublic } from './addresses.ts';
import { Fault } from './fault.ts';
import type { ReadLimits, Received } from './types.ts';

interface Redirect {
  next: string;
}

const MOST_BYTES = 4e6;
const WAIT_MS = 20_000;
const MOST_HOPS = 6;
const REDIRECTS = [301, 302, 303, 307, 308];
const OFFLINE = ['ENOTFOUND', 'EAI_AGAIN', 'ENETUNREACH', 'ENETDOWN', 'EHOSTUNREACH', 'EADDRNOTAVAIL'];
const HEADERS = {
  'user-agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
  accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'accept-language': 'en-GB,en;q=0.9',
  'accept-encoding': 'gzip, deflate, br',
};
const START_OF_PAGE = 2048;

function unpacked(response: http.IncomingMessage) {
  const encoding = response.headers['content-encoding'];
  if (encoding === 'gzip' || encoding === 'deflate') return response.pipe(zlib.createUnzip());
  if (encoding === 'br') return response.pipe(zlib.createBrotliDecompress());
  return response;
}

function receive(
  request: http.ClientRequest,
  response: http.IncomingMessage,
  mostBytes: number,
  resolve: (received: Received) => void,
  reject: (error: Error) => void,
) {
  const source = unpacked(response);
  const parts: Buffer[] = [];
  let size = 0;
  source.on('data', (part: Buffer) => {
    size += part.length;
    if (size > mostBytes) request.destroy(new Fault('big', 'That page is too big to watch.'));
    else parts.push(part);
  });
  source.on('end', () =>
    resolve({
      status: response.statusCode!,
      type: response.headers['content-type'] || '',
      disposition: response.headers['content-disposition'] || '',
      wait: Number(response.headers['retry-after']) || 0,
      body: Buffer.concat(parts),
    }),
  );
  source.on('error', reject);
  response.on('error', reject);
}

function requestOnce(
  url: URL,
  { mostBytes = MOST_BYTES, waitMs = WAIT_MS }: ReadLimits,
): Promise<Redirect | Received> {
  return new Promise((resolve, reject) => {
    const client = url.protocol === 'http:' ? http : https;
    const request = client.get(url, { lookup: lookupPublic, agent: false, headers: HEADERS }, response => {
      const { location } = response.headers;
      if (!REDIRECTS.includes(response.statusCode!) || !location)
        return receive(request, response, mostBytes, resolve, reject);
      response.resume();
      return resolve({ next: location });
    });
    const tooSlow = () => request.destroy(new Fault('slow', 'The page took too long to answer.'));
    const timer = setTimeout(tooSlow, waitMs);
    request.on('close', () => clearTimeout(timer));
    request.on('error', reject);
  });
}

function asFault(error: unknown) {
  if (error instanceof Fault) return error;
  return OFFLINE.includes((error as NodeJS.ErrnoException).code!)
    ? new Fault('offline', 'The page could not be reached.')
    : new Fault('fail', 'The page did not answer.');
}

export async function fetched(link: unknown, limits: ReadLimits = {}) {
  let url = clean(link);
  for (let hop = 0; hop < MOST_HOPS; hop++) {
    const answer = await requestOnce(url, limits).catch(error => {
      throw asFault(error);
    });
    if (!('next' in answer)) return { url: url.href, ...answer };
    url = clean(new URL(answer.next, url).href);
  }
  throw new Fault('fail', 'The page keeps sending visitors somewhere else.');
}

const charsetIn = (text: string, pattern: RegExp) => pattern.exec(text)?.[1];

function decoded(body: Buffer, type: string) {
  const start = body.subarray(0, START_OF_PAGE).toString('latin1');
  const charset =
    charsetIn(type, /charset=["']?([\w-]+)/i) ||
    charsetIn(start, /<meta[^>]+charset=["']?([\w-]+)/i) ||
    'utf-8';
  try {
    return new TextDecoder(charset).decode(body);
  } catch {
    return body.toString('utf8');
  }
}

export async function get(link: unknown) {
  const { body, ...rest } = await fetched(link);
  return { ...rest, text: decoded(body, rest.type) };
}
