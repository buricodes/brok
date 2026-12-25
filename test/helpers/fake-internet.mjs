import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const GUARD = path.join(path.dirname(fileURLToPath(import.meta.url)), 'no-internet.mjs');
export const GOOD_KEY = 'made-up-good-key';

const LISTS = {
  'api.anthropic.com': ['claude-haiku-5-5', 'claude-sonnet-5-6'],
  'openrouter.ai': ['anthropic/claude-sonnet-4', 'anthropic/claude-sonnet-5', 'some/other'],
  'api.groq.com': ['first-model', 'whisper-large'],
};

export async function startFakeInternet(port) {
  const asked = [];
  const server = http.createServer((request, response) => {
    const host = request.url.split('/')[1];
    asked.push(request.url);
    const key = request.headers['x-api-key'] || String(request.headers.authorization || '');
    if (!key.includes(GOOD_KEY)) return response.writeHead(401).end('bad key');
    const data = (LISTS[host] || []).map(id => ({ id }));
    return response.end(JSON.stringify({ data }));
  });
  await new Promise(resolve => server.listen(port, '127.0.0.1', resolve));
  return {
    asked,
    settings: { NODE_OPTIONS: `--import ${GUARD}`, FAKE_INTERNET: `http://127.0.0.1:${port}` },
    stop: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}
