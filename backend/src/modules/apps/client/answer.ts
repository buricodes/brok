import type { RpcAnswer } from '../types.ts';

const MOST_BYTES = 12e6;

function findAnswer(text: string, id: number): RpcAnswer | null {
  let messages: RpcAnswer | RpcAnswer[];
  try {
    messages = JSON.parse(text);
  } catch {
    return null;
  }
  const isAnswer = (message: RpcAnswer) => message?.id === id && ('result' in message || 'error' in message);
  return (Array.isArray(messages) ? messages : [messages]).find(isAnswer) || null;
}

const dataOf = (event: string) =>
  event
    .split(/\r?\n/)
    .filter(line => line.startsWith('data:'))
    .map(line => line.slice('data:'.length).trimStart())
    .join('\n');

export async function readAnswer(response: Response, id: number): Promise<RpcAnswer> {
  const isStream = /event-stream/.test(response.headers.get('content-type') || '');
  const decoder = new TextDecoder();
  let rest = '';
  let size = 0;
  for await (const part of (response.body || []) as AsyncIterable<Uint8Array>) {
    size += part.length;
    if (size > MOST_BYTES) throw new Error('The answer was too big. Ask for less at a time.');
    rest += decoder.decode(part, { stream: true });
    if (!isStream) continue;
    const events = rest.split(/\r?\n\r?\n/);
    rest = events.pop()!;
    for (const event of events) {
      const found = findAnswer(dataOf(event), id);
      if (found) return found;
    }
  }
  const last = findAnswer(isStream ? dataOf(rest) : rest, id);
  if (last) return last;
  throw new Error('It gave no answer.');
}
