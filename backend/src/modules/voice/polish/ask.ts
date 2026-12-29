import type { Config as BrokConfig } from '../../../types/config.ts';
import * as Config from '../../../config/config.ts';
import { hideInside } from '../../../lib/secrets/index.ts';
import { hdrs as headersFor, prov as providerOf } from '../../models/index.ts';

const USUAL_TOKENS = 2048;

interface MessagesAnswer {
  stop_reason?: string;
  content?: { text?: string }[];
}
interface CompletionAnswer {
  choices?: { finish_reason?: string; message?: { content?: string } }[];
}
interface Question {
  system: string;
  user: string;
  signal: AbortSignal;
  mostTokens: number;
}

export const tag = (name: string, content: string | undefined) =>
  content ? `<${name}>\n${content}\n</${name}>\n` : '';

function unwrap(answer: unknown) {
  const text = String(answer || '');
  const blocks = [...text.matchAll(/<text>([\s\S]*?)<\/text>/g)];
  return (blocks.length ? blocks.at(-1)![1]! : text.replace(/<\/?text>/g, '')).trim();
}

async function send<Answer>(config: BrokConfig, address: string, signal: AbortSignal, body: object) {
  const provider = providerOf(config);
  const response = await fetch(provider.base + address, {
    method: 'POST',
    signal,
    headers: {
      ...(headersFor(provider, config.apiKey) as Record<string, string>),
      'content-type': 'application/json',
    },
    body: JSON.stringify(hideInside(body)),
  });
  return (await response.json()) as Answer;
}

async function askClaude(config: BrokConfig, { system, user, signal, mostTokens }: Question) {
  const answer = await send<MessagesAnswer>(config, '/messages', signal, {
    model: config.apiModel,
    max_tokens: mostTokens,
    ...(/haiku-[5-9]/.test(config.apiModel!) ? { thinking: { type: 'disabled' } } : {}),
    system,
    messages: [{ role: 'user', content: user }],
  });
  if (answer.stop_reason === 'max_tokens') return null;
  return unwrap((answer.content ?? []).map(block => block.text ?? '').join('')) || null;
}

async function askOther(config: BrokConfig, { system, user, signal }: Question) {
  const answer = await send<CompletionAnswer>(config, '/chat/completions', signal, {
    model: config.apiModel,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
  });
  const choice = answer.choices?.[0];
  if (choice?.finish_reason === 'length') return null;
  return unwrap(choice?.message?.content) || null;
}

export async function ask(system: string, user: string, timeoutMs: number, mostTokens = USUAL_TOKENS) {
  const config = Config.get();
  const question = { system, user, signal: AbortSignal.timeout(timeoutMs), mostTokens };
  return providerOf(config).anthropic ? askClaude(config, question) : askOther(config, question);
}
