const realFetch = globalThis.fetch;

const event = value => `data: ${JSON.stringify(value)}\n\n`;
const callBlock = (call, index) => [
  {
    type: 'content_block_start',
    index,
    content_block: { type: 'tool_use', id: call.id, name: call.name, input: {} },
  },
  {
    type: 'content_block_delta',
    index,
    delta: { type: 'input_json_delta', partial_json: JSON.stringify(call.args) },
  },
  { type: 'content_block_stop', index },
];
const textBlock = (text, index) => [
  { type: 'content_block_start', index, content_block: { type: 'text', text: '' } },
  { type: 'content_block_delta', index, delta: { type: 'text_delta', text } },
  { type: 'content_block_stop', index },
];

function answerWith({ text, calls = [] }) {
  const blocks = [
    ...(text ? textBlock(text, 0) : []),
    ...calls.flatMap((call, index) => callBlock(call, index + (text ? 1 : 0))),
  ];
  const usage = { input_tokens: 100, cache_read_input_tokens: 20, cache_creation_input_tokens: 10 };
  return [
    { type: 'message_start', message: { model: 'claude-haiku-5-5', usage } },
    ...blocks,
    { type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 7 } },
    { type: 'message_stop' },
  ]
    .map(event)
    .join('');
}

function streamed({ pieces, name = 'act', stop = 'tool_use' }) {
  const encoder = new TextEncoder();
  return new ReadableStream({
    async start(controller) {
      const send = value => controller.enqueue(encoder.encode(event(value)));
      try {
        send({ type: 'message_start', message: { model: 'claude-haiku-5-5', usage: { input_tokens: 100 } } });
        const content_block = { type: 'tool_use', id: 'live', name, input: {} };
        send({ type: 'content_block_start', index: 0, content_block });
        for (const piece of pieces) {
          const partial_json = typeof piece === 'function' ? await piece() : piece;
          if (partial_json)
            send({
              type: 'content_block_delta',
              index: 0,
              delta: { type: 'input_json_delta', partial_json },
            });
        }
        send({ type: 'content_block_stop', index: 0 });
        send({ type: 'message_delta', delta: { stop_reason: stop }, usage: { output_tokens: 7 } });
        controller.close();
      } catch (error) {
        controller.error(error);
      }
    },
  });
}

export function useFakeClaudeApi() {
  let calls = 0;
  const api = {
    asked: [],
    script: [],
    reset: () => {
      calls = 0;
      api.asked.length = 0;
      api.script.length = 0;
    },
  };
  globalThis.fetch = async (address, options) => {
    const { host } = new URL(address);
    if (/^(127\.0\.0\.1|localhost):/.test(host)) return realFetch(address, options);
    if (host !== 'api.anthropic.com') throw new Error(`A test tried to reach ${host}`);
    options.signal?.throwIfAborted();
    api.asked.push(JSON.parse(options.body));
    const next = api.script.shift();
    if (!next) throw new Error('The script of this test has no answer left');
    if (next.status) return new Response(next.body || 'no', { status: next.status });
    const reply = typeof next === 'function' ? await next() : next;
    if (reply.pieces)
      return new Response(streamed(reply), { headers: { 'content-type': 'text/event-stream' } });
    const numbered = (reply.calls || []).map(call => ({ id: `call${++calls}`, ...call }));
    return new Response(answerWith({ ...reply, calls: numbered }), {
      headers: { 'content-type': 'text/event-stream' },
    });
  };
  return api;
}

export const act = (doing, ...steps) => ({ calls: [{ name: 'act', args: { doing, steps } }] });
export const finish = (report, done = true) => ({ calls: [{ name: 'finish', args: { done, report } }] });
