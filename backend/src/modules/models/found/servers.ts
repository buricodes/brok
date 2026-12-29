import type { InServer } from './types.ts';

const A_SERVER = { name: 'a model server', path: '/v1' };
const USUAL_PORTS: Record<string, typeof A_SERVER> = {
  1234: { name: 'LM Studio', path: '/v1' },
  1337: { name: 'Jan', path: '/v1' },
  4891: { name: 'GPT4All', path: '/v1' },
  5001: { name: 'KoboldCpp', path: '/v1' },
  8000: A_SERVER,
  8080: A_SERVER,
  12434: { name: 'Docker', path: '/engines/v1' },
};
const ANSWER_WITHIN = 700;
const LOOK_AGAIN_AFTER = 5000;
const MOST_MODELS = 40;
const NOT_FOR_CHAT = /embed|whisper|rerank|tts|stable-diffusion/i;

interface Listed {
  object?: string;
  data?: { id?: unknown }[];
}

const ports = () =>
  process.env.BROK_MODEL_PORTS === undefined
    ? Object.keys(USUAL_PORTS)
    : process.env.BROK_MODEL_PORTS.split(',').filter(Boolean);

export function serverAt(port: string) {
  const { name, path } = USUAL_PORTS[port] ?? A_SERVER;
  return { name, base: `http://127.0.0.1:${port}${path}` };
}

async function modelsAt(port: string): Promise<InServer[]> {
  const { name, base } = serverAt(port);
  try {
    const response = await fetch(`${base}/models`, {
      signal: AbortSignal.timeout(ANSWER_WITHIN),
      redirect: 'error',
    });
    const { object, data } = (await response.json()) as Listed;
    if (!response.ok || object !== 'list' || !Array.isArray(data)) return [];
    return data
      .map(({ id }) => id)
      .filter((id): id is string => typeof id === 'string' && !!id && !NOT_FOR_CHAT.test(id))
      .slice(0, MOST_MODELS)
      .map(id => ({ id, port, server: name }));
  } catch {
    return [];
  }
}

let last: { at: number; models: InServer[] } = { at: 0, models: [] };

export async function inServers(isFresh = false) {
  if (isFresh || Date.now() - last.at > LOOK_AGAIN_AFTER)
    last = { at: Date.now(), models: (await Promise.all(ports().map(modelsAt))).flat() };
  return last.models;
}
