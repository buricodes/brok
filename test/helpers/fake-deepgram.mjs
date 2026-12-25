import http from 'node:http';
import { createRequire } from 'node:module';

const { WebSocketServer } = createRequire(new URL('../../backend/package.json', import.meta.url))('ws');
const TO_HERE = new URL('./to-fake-deepgram.mjs', import.meta.url).href;

export const word = (text, start, speaker = 0) => ({
  word: text.toLowerCase(),
  punctuated_word: text,
  start,
  end: start + 0.5,
  speaker,
});

function lineFor(client, request) {
  const line = {
    asked: new URL(request.url, 'http://x').searchParams,
    key: request.headers['sec-websocket-protocol'],
    sound: [],
    orders: [],
    say: (words, { channel = 0, start = 0, duration = 1, final = true, last = false } = {}) =>
      client.send(
        JSON.stringify({
          type: 'Results',
          channel_index: [channel, 2],
          start,
          duration,
          is_final: final,
          from_finalize: last,
          channel: { alternatives: [{ transcript: words.map(({ word }) => word).join(' '), words }] },
        }),
      ),
    send: text => client.send(text),
    cut: () => client.terminate(),
  };
  client.on('message', (data, isBinary) => {
    if (isBinary) return line.sound.push(data);
    const order = JSON.parse(data).type;
    line.orders.push(order);
    if (order === 'Finalize') line.say([], { last: true });
  });
  return line;
}

export async function startFakeDeepgram() {
  const deepgram = {
    asked: [],
    lines: [],
    answers: {
      '/v1/projects': () => ({ projects: [] }),
      '/v1/models': () => ({ tts: [] }),
      '/v1/listen': () => ({}),
    },
    refuses: false,
    stop: () => {
      server.closeAllConnections();
      server.close();
    },
  };
  const server = http.createServer(async (request, response) => {
    const parts = [];
    for await (const part of request) parts.push(part);
    const url = new URL(request.url, 'http://x');
    const body = Buffer.concat(parts);
    const { method, headers } = request;
    deepgram.asked.push({ method, path: url.pathname, query: url.searchParams, headers, body });
    if (deepgram.refuses) return response.writeHead(401).end('no');
    const answer = deepgram.answers[url.pathname]?.({ query: url.searchParams, body });
    if (answer === undefined) return response.writeHead(500).end('it fell over');
    return response.end(Buffer.isBuffer(answer) ? answer : JSON.stringify(answer));
  });
  const sockets = new WebSocketServer({ noServer: true });
  server.on('upgrade', (request, socket, head) => {
    if (deepgram.refuses) return socket.destroy();
    return sockets.handleUpgrade(request, socket, head, client =>
      deepgram.lines.push(lineFor(client, request)),
    );
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  deepgram.settings = {
    BROK_DEEPGRAM_API: `http://127.0.0.1:${port}`,
    BROK_DEEPGRAM_LIVE: `ws://127.0.0.1:${port}/v1/listen`,
    FAKE_DEEPGRAM: `127.0.0.1:${port}`,
    NODE_OPTIONS: `--import=${TO_HERE}`,
  };
  return deepgram;
}
