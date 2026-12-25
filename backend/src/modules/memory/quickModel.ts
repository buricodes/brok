import * as Config from '../../config/config.ts';
import { hdrs, prov } from '../models/index.ts';

interface AnthropicAnswer {
  content?: null | { type: string; text?: string }[];
}

const textIn = ({ content }: AnthropicAnswer) =>
  (content ?? [])
    .filter(({ type }) => type === 'text')
    .map(({ text }) => text ?? '')
    .join('');

export async function haiku(system: string, user: string, { max = 800, ms = 20_000 } = {}) {
  const config = Config.get();
  const provider = prov(config);
  const signal = AbortSignal.timeout(ms);
  const send = async (address: string, question: object) => {
    const answer = await fetch(provider.base + address, {
      method: 'POST',
      signal,
      headers: { ...hdrs(provider, config.apiKey), 'content-type': 'application/json' },
      body: JSON.stringify({ model: config.apiModel, ...question }),
    });
    return answer.json();
  };
  const question = { role: 'user', content: user };
  if (provider.anthropic)
    return textIn(
      await send('/messages', {
        max_tokens: max,
        thinking: { type: 'disabled' },
        system,
        messages: [question],
      }),
    );
  const answer = await send('/chat/completions', {
    messages: [{ role: 'system', content: system }, question],
  });
  return answer.choices?.[0]?.message?.content || '';
}

export const jsonIn = (text: string): unknown =>
  JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
