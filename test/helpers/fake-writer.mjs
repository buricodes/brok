import http from 'node:http';

export async function startFakeWriter() {
  const writer = {
    asked: [],
    answer: () => '',
    stop: () => {
      server.closeAllConnections();
      server.close();
    },
  };
  const server = http.createServer(async (request, response) => {
    let body = '';
    for await (const part of request) body += part;
    const [system, user] = JSON.parse(body).messages.map(message => message.content);
    writer.asked.push({ system, user });
    const content = await writer.answer({ system, user });
    if (content === null) return response.writeHead(500).end('broken');
    response.writeHead(200, { 'content-type': 'application/json' });
    return response.end(JSON.stringify({ choices: [{ message: { content } }] }));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  writer.settings = {
    apiProvider: 'custom',
    apiModel: 'small-writer',
    apiBaseUrl: `http://127.0.0.1:${port}/v1`,
    apiKey: 'made-up',
  };
  return writer;
}
