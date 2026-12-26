import http from 'node:http';

const words = text => ({ choices: [{ delta: { content: text } }] });
const step = (name, input) => ({
  choices: [
    {
      delta: {
        tool_calls: [{ index: 0, id: 'call1', function: { name, arguments: JSON.stringify(input) } }],
      },
    },
  ],
});

function answerTo(messages) {
  const last = messages.at(-1);
  if (last.role === 'tool') return [words('The step '), words('is over')];
  const use = /scene:use (\w+) (.*)/.exec(last.content);
  if (use) return [step(use[1], JSON.parse(use[2]))];
  if (/scene:silent/.test(last.content)) return [];
  if (/scene:step/.test(last.content)) return [step('Bash', { command: 'echo from-the-step' })];
  return [words('Hello '), words('from the server')];
}

export async function startFakeModel(port) {
  const asked = [];
  const server = http.createServer((request, response) => {
    let body = '';
    request.on('data', data => (body += data));
    request.on('end', () => {
      if (!body) return response.end(JSON.stringify({ data: [{ id: 'small-model' }] }));
      const question = JSON.parse(body);
      asked.push(question);
      const text = String(question.messages.at(-1).content);
      if (/scene:refuse/.test(text)) return response.writeHead(500).end('the model fell over');
      if (/scene:wait/.test(text)) return undefined;
      response.writeHead(200, { 'content-type': 'text/event-stream' });
      for (const part of answerTo(question.messages)) response.write(`data: ${JSON.stringify(part)}\n\n`);
      return response.end('data: [DONE]\n\n');
    });
  });
  await new Promise(resolve => server.listen(port, '127.0.0.1', resolve));
  return {
    url: `http://127.0.0.1:${port}/v1`,
    asked,
    stop: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}
