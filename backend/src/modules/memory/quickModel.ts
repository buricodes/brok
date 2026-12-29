import * as Config from '../../config/config.ts';
import { hideInside } from '../../lib/secrets/index.ts';
import { hdrs, prov } from '../models/index.ts';

interface AnthropicAnswer {
  content?: null | { type: string; text?: string }[];
}

const textIn = ({ content }: AnthropicAnswer) =>
  (content ?? [])
    .filter(({ type }) => type === 'text')
    .map(({ text }) => text ?? '')
    .join('');

interface QuickPicture {
  mediaType: string;
  data: string;
}
interface QuickOptions {
  max?: number;
  ms?: number;
  picture?: QuickPicture;
}

function contentOf(words: string, picture: QuickPicture | undefined, isAnthropic: boolean) {
  if (!picture) return words;
  const { mediaType, data } = picture;
  const shown = isAnthropic
    ? { type: 'image', source: { type: 'base64', media_type: mediaType, data } }
    : { type: 'image_url', image_url: { url: `data:${mediaType};base64,${data}` } };
  return [shown, { type: 'text', text: words }];
}

export async function haiku(
  system: string,
  user: string,
  { max = 800, ms = 20_000, picture }: QuickOptions = {},
) {
  const config = Config.get();
  const provider = prov(config);
  const signal = AbortSignal.timeout(ms);
  const send = async (address: string, question: object) => {
    const answer = await fetch(provider.base + address, {
      method: 'POST',
      signal,
      headers: { ...hdrs(provider, config.apiKey), 'content-type': 'application/json' },
      body: JSON.stringify(hideInside({ model: config.apiModel, ...question })),
    });
    if (picture && !answer.ok) throw new Error(`${answer.status}: ${(await answer.text()).slice(0, 500)}`);
    return answer.json();
  };
  const question = { role: 'user', content: contentOf(user, picture, !!provider.anthropic) };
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
