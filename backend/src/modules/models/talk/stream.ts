import type { ToolInput } from '../types.ts';

const END = '[DONE]';

function parseLine<News>(line: string): News | null {
  if (!line.startsWith('data:')) return null;
  const data = line.slice('data:'.length).trim();
  if (!data || data === END) return null;
  try {
    return JSON.parse(data);
  } catch {
    return null;
  }
}

export async function* readNews<News>(response: Response): AsyncGenerator<News> {
  const decoder = new TextDecoder();
  let waiting = '';
  for await (const chunk of response.body!) {
    waiting += decoder.decode(chunk, { stream: true });
    const lines = waiting.split('\n');
    waiting = lines.pop()!;
    for (const line of lines) {
      const news = parseLine<News>(line.trim());
      if (news !== null) yield news;
    }
  }
}

export function parseInput(text: string): ToolInput {
  try {
    return JSON.parse(text || '{}');
  } catch {
    return {};
  }
}
