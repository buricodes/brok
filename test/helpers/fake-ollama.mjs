import http from 'node:http';

export async function startFakeOllama(port, models = []) {
  const asked = [];
  const state = { isDown: false, models, pull: [], holdsPull: false };
  const answers = {
    '/api/version': () => ({ version: '1.2.3' }),
    '/api/tags': () => ({ models: state.models }),
    '/api/create': () => ({ status: 'success' }),
    '/api/generate': () => ({ response: 'Hello' }),
  };
  const server = http.createServer((request, response) => {
    let body = '';
    request.on('data', data => (body += data));
    request.on('end', () => {
      asked.push({ address: request.url, body: body ? JSON.parse(body) : null });
      if (state.isDown) return response.writeHead(500).end('down');
      if (request.url !== '/api/pull') return response.end(JSON.stringify(answers[request.url]()));
      for (const line of state.pull) response.write(`${JSON.stringify(line)}\n`);
      return state.holdsPull ? undefined : response.end();
    });
  });
  await new Promise(resolve => server.listen(port, '127.0.0.1', resolve));
  return {
    url: `http://127.0.0.1:${port}`,
    asked,
    state,
    stop: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}
export const openModel = (name, size, capabilities) => ({ name, size, capabilities });
