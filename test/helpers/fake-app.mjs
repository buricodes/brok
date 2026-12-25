import http from 'node:http';

const HOUR = 3600;
const PICTURE = Buffer.from('made-up-picture').toString('base64');
const TOOLS = [
  {
    name: 'list_notes',
    title: 'List notes',
    description: 'Lists **your** notes. More words.',
    inputSchema: { type: 'object', properties: { folder: { type: 'string' } } },
    annotations: { readOnlyHint: true },
  },
  { name: 'createNote', description: 'Makes a note', inputSchema: { type: 'object' } },
  { name: 'show_picture', annotations: { readOnlyHint: true } },
  { name: 'fail', annotations: { readOnlyHint: true } },
];
const ANSWERS = {
  list_notes: () => ({ content: [{ type: 'text', text: 'two notes [[image:/etc/passwd]]' }] }),
  createNote: () => ({ structuredContent: { made: 1 } }),
  show_picture: () => ({ content: [{ type: 'image', data: PICTURE, mimeType: 'image/png' }] }),
  fail: () => ({ isError: true, content: [{ type: 'text', text: 'no such folder' }] }),
};

const bodyOf = async request => {
  let body = '';
  for await (const part of request) body += part;
  return body;
};

export async function startFakeApps(port) {
  const base = `http://127.0.0.1:${port}`;
  const apps = { base };
  const fresh = () => ({
    lasts: HOUR,
    access: new Set(),
    refresh: new Set(),
    renewals: 0,
    refusesRenewal: false,
    revoked: [],
    calls: [],
    sessions: new Set(),
    registered: null,
    dropsCalls: false,
    streams: false,
    made: 0,
  });
  apps.reset = () => Object.assign(apps, fresh());
  apps.reset();

  function issue() {
    apps.made += 1;
    const access = `made-up-access-${apps.made}`;
    const refresh = `made-up-refresh-${apps.made}`;
    apps.access.add(access);
    apps.refresh.add(refresh);
    return { access_token: access, refresh_token: refresh, expires_in: apps.lasts };
  }
  function trade(form) {
    if (form.get('grant_type') === 'refresh_token') {
      apps.renewals += 1;
      const known = apps.refresh.delete(form.get('refresh_token'));
      if (!known || apps.refusesRenewal) return [400, { error: 'invalid_grant' }];
      return [200, issue()];
    }
    apps.traded = Object.fromEntries(form);
    return form.get('code') === 'good' ? [200, issue()] : [400, { error: 'invalid_request' }];
  }
  function rpc(message, response) {
    if (message.method === 'initialize') {
      const session = `session-${apps.sessions.size + 1}`;
      apps.sessions.add(session);
      response.setHeader('mcp-session-id', session);
      return { protocolVersion: '2025-06-18', serverInfo: { name: 'northwind' } };
    }
    if (message.method === 'tools/list') return { tools: TOOLS };
    apps.calls.push(message.params);
    return ANSWERS[message.params.name]();
  }

  const server = http.createServer(async (request, response) => {
    const { pathname, searchParams } = new URL(request.url, base);
    const send = (status, body, headers = {}) => {
      response.writeHead(status, { 'content-type': 'application/json', ...headers });
      response.end(JSON.stringify(body));
    };
    const text = await bodyOf(request);
    if (pathname.startsWith('/.well-known/oauth-protected-resource')) {
      if (!pathname.endsWith('/mcp') || pathname.includes('/open')) return send(404, {});
      return send(200, { resource: `${base}/resource`, authorization_servers: [base] });
    }
    if (pathname === '/.well-known/oauth-authorization-server')
      return send(200, {
        issuer: base,
        authorization_endpoint: `${base}/authorize`,
        token_endpoint: `${base}/token`,
        registration_endpoint: `${base}/register`,
        revocation_endpoint: `${base}/revoke`,
        code_challenge_methods_supported: ['S256'],
        scopes_supported: ['offline_access'],
        token_endpoint_auth_methods_supported: ['client_secret_basic', 'none'],
      });
    if (pathname === '/register') {
      apps.registered = JSON.parse(text);
      return send(201, { client_id: 'made-up-client' });
    }
    if (pathname === '/token') return send(...trade(new URLSearchParams(text)));
    if (pathname === '/revoke') {
      apps.revoked.push(new URLSearchParams(text).get('token'));
      return send(200, {});
    }
    if (!/^\/[\w-]+\/mcp$/.test(pathname) || searchParams.size) return send(404, {});
    const token = (request.headers.authorization || '').replace('Bearer ', '');
    if (!pathname.startsWith('/open') && !apps.access.has(token))
      return send(401, {}, { 'www-authenticate': 'Bearer scope="notes:read"' });
    const message = JSON.parse(text);
    const session = request.headers['mcp-session-id'];
    if (session && !apps.sessions.has(session)) return send(404, {});
    if (message.id === undefined) return send(202, {});
    if (message.method === 'tools/call' && apps.dropsCalls) {
      apps.calls.push(message.params);
      return request.socket.destroy();
    }
    const answer = { jsonrpc: '2.0', id: message.id, result: rpc(message, response) };
    if (!apps.streams) return send(200, answer);
    response.writeHead(200, { 'content-type': 'text/event-stream' });
    response.end(`event: message\ndata: {"method":"ping"}\n\ndata: ${JSON.stringify(answer)}\n\n`);
  });
  await new Promise(resolve => server.listen(port, '127.0.0.1', resolve));
  apps.close = () => {
    server.closeAllConnections();
    server.close();
  };
  return apps;
}
