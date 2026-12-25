import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const TOKEN = 'made-up-notch-token';

export async function startFakeNotch() {
  const notch = {
    asked: [],
    answers: {},
    letIn: () => fs.writeFileSync(path.join(process.env.BROK_DATA, 'mascot.token'), TOKEN),
    stop: () => {
      server.closeAllConnections();
      server.close();
    },
  };
  const server = http.createServer(async (request, response) => {
    let body = '';
    for await (const part of request) body += part;
    if (request.headers.authorization !== `Bearer ${TOKEN}`) return response.writeHead(401).end('{}');
    const given = body ? JSON.parse(body) : null;
    notch.asked.push([request.url, given]);
    const answer = notch.answers[request.url.split('?')[0]];
    if (!answer) return response.writeHead(404).end('{}');
    response.writeHead(200, { 'content-type': 'application/json' });
    return response.end(JSON.stringify(answer(given)));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  notch.settings = { BROK_NOTCH_URL: `http://127.0.0.1:${port}` };
  return notch;
}
