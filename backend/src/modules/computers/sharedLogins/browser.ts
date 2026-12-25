import { headersFor, openSocket } from '../boxKeys.ts';
import type { BrowserPage, Cookie, SharedBox } from '../types.ts';
import { forBrowser, idOf, isLive, signatureOf } from './cookies.ts';

const REACH_MS = 5000;
const ANSWER_MS = 10_000;
const PICTURE_MS = 8000;

async function fetchJson(port: number, address: string) {
  const url = `http://127.0.0.1:${port}/json/${address}`;
  return (await fetch(url, { headers: headersFor(port), signal: AbortSignal.timeout(REACH_MS) })).json();
}

const throughPort = (address: unknown, port: number) =>
  String(address).replace(/^ws:\/\/[^/]+/, `ws://127.0.0.1:${port}`);

function askOnce<Answer>(socket: WebSocket, method: string, params: object, timeoutMs: number) {
  return new Promise<Answer>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), timeoutMs);
    socket.onerror = () => {
      clearTimeout(timer);
      reject(new Error('cdp'));
    };
    socket.onopen = () => socket.send(JSON.stringify({ id: 1, method, params }));
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(data);
      if (message.id !== 1) return;
      clearTimeout(timer);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    };
  });
}

async function ask<Answer>(
  port: number,
  given: unknown,
  method: string,
  params: object,
  timeoutMs = ANSWER_MS,
) {
  const socket = openSocket(throughPort(given, port), port);
  try {
    return await askOnce<Answer>(socket, method, params, timeoutMs);
  } finally {
    socket.close();
  }
}

async function askBrowser(port: number, method: string, params: object = {}) {
  const { webSocketDebuggerUrl } = await fetchJson(port, 'version');
  const result = await ask<{ cookies: Cookie[] }>(port, webSocketDebuggerUrl, method, params);
  return { ...result, browser: String(webSocketDebuggerUrl).split('/').pop() };
}

export async function readCookies(port: number) {
  const { browser, cookies } = await askBrowser(port, 'Storage.getCookies');
  return { browser, cookies: cookies.filter(isLive) };
}

export async function writeCookies(port: number, cookies: Cookie[]) {
  if (cookies.length) await askBrowser(port, 'Storage.setCookies', { cookies: cookies.map(forBrowser) });
}

export async function giveCookies({ cdp }: SharedBox, cookies: Cookie[]) {
  if (!cookies.length) return [];
  try {
    await writeCookies(cdp, cookies);
  } catch {
    for (const cookie of cookies) await writeCookies(cdp, [cookie]).catch(() => {});
  }
  const wanted = new Set(cookies.map(idOf));
  const there = (await readCookies(cdp)).cookies.filter(cookie => wanted.has(idOf(cookie)));
  return there.map(cookie => [idOf(cookie), signatureOf(cookie)] as const);
}

export async function shot(port: number) {
  const pages: BrowserPage[] = await fetchJson(port, 'list');
  const page = pages.find(({ type }) => type === 'page');
  if (!page) return null;
  const params = { format: 'jpeg', quality: 80 };
  const picture = await ask<{ data?: string } | undefined>(
    port,
    page.webSocketDebuggerUrl,
    'Page.captureScreenshot',
    params,
    PICTURE_MS,
  );
  if (!picture?.data) throw new Error('no picture');
  return Buffer.from(picture.data, 'base64');
}
