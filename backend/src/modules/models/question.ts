import * as Config from '../../config/config.ts';
import { hideInside } from '../../lib/secrets/index.ts';
import type { Config as Settings } from '../../types/config.ts';
import { headersFor, providerOf, type Provider } from './providers.ts';

const ANSWER_TOKENS = 400;

async function post<Reply>(provider: Provider, settings: Settings, address: string, body: object) {
  const response = await fetch(provider.base + address, {
    method: 'POST',
    headers: { ...headersFor(provider, settings.apiKey), 'content-type': 'application/json' },
    body: JSON.stringify(hideInside(body)),
  });
  return (await response.json()) as Reply;
}

export async function complete(prompt: string): Promise<string> {
  const settings = Config.get();
  const provider = providerOf(settings);
  const model = settings.apiModel;
  const messages = [{ role: 'user', content: prompt }];
  if (provider.anthropic) {
    const answer = await post<{ content?: { text?: string }[] }>(provider, settings, '/messages', {
      model,
      max_tokens: ANSWER_TOKENS,
      thinking: { type: 'disabled' },
      messages,
    });
    return (answer.content ?? []).map(block => block.text ?? '').join('');
  }
  const answer = await post<{ choices?: { message?: { content?: string } }[] }>(
    provider,
    settings,
    '/chat/completions',
    { model, messages },
  );
  return answer.choices?.[0]?.message?.content ?? '';
}
