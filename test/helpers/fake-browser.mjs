import http from 'node:http';
import { createRequire } from 'node:module';

const { WebSocketServer } = createRequire(new URL('../../backend/package.json', import.meta.url))('ws');
const sameCookie = (a, b) => a.name === b.name && a.domain === b.domain && a.path === b.path;
let started = 0;

export function cookie(name, value, more = {}) {
  const expires = Math.round(Date.now() / 1000) + 86_400;
  return {
    name,
    value,
    domain: '.example.com',
    path: '/',
    secure: true,
    httpOnly: true,
    session: false,
    expires,
    ...more,
  };
}

export async function startFakeBrowser(port) {
  const browser = { cookies: [], asked: [], refuses: () => false, hasPage: true };
  const answers = {
    'Storage.getCookies': () => ({ cookies: browser.cookies }),
    'Storage.setCookies': ({ cookies }) => {
      if (cookies.some(browser.refuses)) return null;
      for (const one of cookies) {
        browser.cookies = browser.cookies.filter(other => !sameCookie(one, other));
        const isOver = one.expires && one.expires * 1000 < Date.now();
        if (!isOver) browser.cookies.push({ session: !one.expires, ...one });
      }
      return {};
    },
    'Page.captureScreenshot': () => ({ data: Buffer.from('a picture').toString('base64') }),
  };
  browser.restart = () => (browser.id = `browser${++started}`);
  browser.valueOf = name => browser.cookies.find(one => one.name === name)?.value;
  browser.restart();
  const server = http.createServer((request, response) => {
    const socket = path => ({ webSocketDebuggerUrl: `ws://elsewhere:1/devtools/${path}` });
    if (request.url === '/json/version') return response.end(JSON.stringify(socket(`browser/${browser.id}`)));
    const pages = browser.hasPage ? [{ type: 'page', id: 'p1', ...socket('page/p1') }] : [];
    return response.end(JSON.stringify(pages));
  });
  new WebSocketServer({ server }).on('connection', socket =>
    socket.on('message', data => {
      const { id, method, params } = JSON.parse(data);
      browser.asked.push([method, params]);
      const result = answers[method]?.(params);
      socket.send(JSON.stringify(result ? { id, result } : { id, error: { message: 'refused' } }));
    }),
  );
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  browser.stop = () => {
    server.closeAllConnections();
    server.close();
  };
  return browser;
}
