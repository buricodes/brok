import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const TOKEN = 'made-up-token';

const bodyOf = request =>
  new Promise(resolve => {
    let body = '';
    request.on('data', data => (body += data));
    request.on('end', () => resolve(body ? JSON.parse(body) : null));
  });

export async function startFakeNotch(port, dataFolder) {
  fs.writeFileSync(path.join(dataFolder, 'mascot.token'), TOKEN);
  const notch = { asked: [], answers: {}, url: `http://127.0.0.1:${port}` };
  const server = http.createServer(async (request, response) => {
    const url = new URL(request.url, notch.url);
    const given = await bodyOf(request);
    if (request.headers.authorization !== `Bearer ${TOKEN}`) return response.writeHead(401).end();
    notch.asked.push({ route: url.pathname + url.search, given });
    const answer = await notch.answers[url.pathname]?.(given, url.searchParams);
    if (answer === undefined) return response.writeHead(404).end();
    if (answer.status) return response.writeHead(answer.status, answer.headers).end(answer.body);
    response.writeHead(200, { 'content-type': 'application/json' });
    return response.end(JSON.stringify(answer));
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  notch.stop = () => {
    server.closeAllConnections();
    server.close();
  };
  return notch;
}
