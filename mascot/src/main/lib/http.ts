import type { IncomingMessage, ServerResponse } from 'node:http';

export function answerJson(response: ServerResponse, answer: unknown, status = 200) {
  response.writeHead(status, { 'content-type': 'application/json' });
  response.end(JSON.stringify(answer));
}

export function answerNothing(response: ServerResponse, status: number) {
  response.writeHead(status);
  response.end();
}

export async function readText(request: IncomingMessage) {
  const parts: Buffer[] = [];
  for await (const part of request) parts.push(Buffer.from(part));
  return Buffer.concat(parts).toString('utf8');
}

export async function readJson(request: IncomingMessage): Promise<unknown> {
  const text = await readText(request);
  try {
    return JSON.parse(text || '{}');
  } catch {
    return {};
  }
}
