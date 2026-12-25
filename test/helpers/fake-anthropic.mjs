import http from 'node:http';

export const starts = (model = 'claude-haiku-5-5', input = 10) => ({
  type: 'message_start',
  message: { model, usage: { input_tokens: input } },
});
export const says = (index, text) => [
  { type: 'content_block_start', index, content_block: { type: 'text', text: '' } },
  { type: 'content_block_delta', index, delta: { type: 'text_delta', text } },
];
export const thinks = (index, thinking, signature) => [
  { type: 'content_block_start', index, content_block: { type: 'thinking', thinking: '' } },
  { type: 'content_block_delta', index, delta: { type: 'thinking_delta', thinking } },
  { type: 'content_block_delta', index, delta: { type: 'signature_delta', signature } },
];
export const uses = (index, id, name, input) => {
  const json = JSON.stringify(input);
  return [
    { type: 'content_block_start', index, content_block: { type: 'tool_use', id, name } },
    {
      type: 'content_block_delta',
      index,
      delta: { type: 'input_json_delta', partial_json: json.slice(0, 5) },
    },
    { type: 'content_block_delta', index, delta: { type: 'input_json_delta', partial_json: json.slice(5) } },
  ];
};
export const ends = (output = 5, stopReason = 'end_turn') => ({
  type: 'message_delta',
  delta: { stop_reason: stopReason },
  usage: { output_tokens: output },
});

export async function startFakeAnthropic(port) {
  const asked = [];
  const replies = [];
  const server = http.createServer((request, response) => {
    let body = '';
    request.on('data', data => (body += data));
    request.on('end', () => {
      asked.push({ headers: request.headers, address: request.url, ...(body ? JSON.parse(body) : {}) });
      const reply = replies.shift();
      if (reply.status) return response.writeHead(reply.status).end(reply.text);
      if (reply.json) return response.end(JSON.stringify(reply.json));
      const lines = reply.flat().map(event => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
      const whole = lines.join('');
      const half = Math.floor(whole.length / 2);
      response.write(whole.slice(0, half));
      return setTimeout(() => response.end(whole.slice(half)), 5);
    });
  });
  await new Promise(resolve => server.listen(port, '127.0.0.1', resolve));
  return {
    url: `http://127.0.0.1:${port}/v1`,
    asked,
    replyWith: (...next) => replies.push(...next),
    stop: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}
