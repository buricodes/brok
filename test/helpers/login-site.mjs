import http from 'node:http';

const USER_FIELD = '<label>Email <input name="user" type="email" autocomplete="username"></label>';
const PASSWORD_FIELD = '<label>Password <input name="pass" type="password"></label>';
const form = (fields, action) =>
  `<form method="post" action="${action}">${fields}<button type="submit">Sign in</button></form>`;
const PAGES = {
  '/login': form(USER_FIELD + PASSWORD_FIELD, '/in'),
  '/steps': form(USER_FIELD, '/password'),
  '/password': form(PASSWORD_FIELD, '/in'),
  '/account': form(`${USER_FIELD}${PASSWORD_FIELD}<input name="again" type="password">`, '/in'),
  '/moves': form(USER_FIELD + PASSWORD_FIELD, '/in'),
  '/code': form('<input name="otp" autocomplete="one-time-code">', '/in'),
  '/welcome': '<h1>Welcome</h1>',
};
const LANDS_ON = { right: '/welcome', 'needs a code': '/code' };

export async function startLoginSite(port) {
  const site = { posted: [], visits: [] };
  const show = (response, name) => {
    response.setHeader('content-type', 'text/html');
    response.end(`<!doctype html><title>${name}</title>${PAGES[name] ?? ''}`);
  };
  const server = http.createServer(async (request, response) => {
    if (request.method === 'GET') {
      const isSecondVisit = site.visits.includes('/moves') && request.url === '/moves';
      site.visits.push(request.url);
      if (!isSecondVisit) return show(response, request.url);
      return response.writeHead(302, { location: `http://127.0.0.1:${port}/login` }).end();
    }
    let body = '';
    for await (const part of request) body += part;
    const given = Object.fromEntries(new URLSearchParams(body));
    site.posted.push(given);
    if (request.url === '/password') return show(response, '/password');
    return response.writeHead(303, { location: LANDS_ON[given.pass] ?? '/login' }).end();
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  site.stop = () => {
    server.closeAllConnections();
    server.close();
  };
  return site;
}
