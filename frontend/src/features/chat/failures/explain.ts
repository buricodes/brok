export type WayOut = 'brain' | 'accounts' | 'fresh' | 'model';

export interface Explained {
  title: string;
  body: string;
  wayOut?: WayOut;
  canRetry: boolean;
}

type Rule = [pattern: RegExp, explain: (name: string, text: string) => Partial<Explained>];

const OUT_OF_USAGE = /^Out of Claude usage on this account: /;
const SWITCH_HINT = / ?Switch account( or model)? in (Brok setup|Settings) to keep going\.$/;

const RULES: Rule[] = [
  [
    /^No agent found|Pick a provider, paste a key/,
    name => ({
      title: `${name} isn't set up yet`,
      body: 'Connect Claude Code or add an API key, then try again.',
      wayOut: 'brain',
    }),
  ],
  [
    /^Out of Claude usage/,
    (_, text) => ({
      title: 'Out of Claude usage',
      body: `${text.replace(OUT_OF_USAGE, '').replace(SWITCH_HINT, '')} Switch to another account or model to keep going.`.trim(),
      wayOut: 'accounts',
    }),
  ],
  [
    /credit balance|billing|insufficient_quota/i,
    () => ({
      title: 'Your API credit has run out',
      body: 'Add credit with your API provider, then try again.',
      wayOut: 'brain',
    }),
  ],
  [
    /authentication|invalid x-api-key|invalid.api.key|\b(401|403):/i,
    () => ({
      title: "Your API key wasn't accepted",
      body: 'It may be wrong, expired or switched off. Check the key in Settings.',
      wayOut: 'brain',
    }),
  ],
  [
    /prompt is too long|context.{0,20}(length|window|limit)|too many tokens|\b413:/i,
    name => ({
      title: 'This chat has got too long',
      body: `Start a new conversation. ${name} keeps its memories and skills, but this chat is cleared.`,
      wayOut: 'fresh',
      canRetry: false,
    }),
  ],
  [
    /model declined|refus/i,
    () => ({
      title: 'The model declined this one',
      body: 'Try another model, or ask in a different way.',
      wayOut: 'model',
    }),
  ],
  [
    /\b404:.*model|model.*(not_found|not found|does not exist)/i,
    () => ({
      title: "This model isn't available",
      body: 'Choose another one, then try again.',
      wayOut: 'model',
    }),
  ],
  [
    /overloaded|\b(500|502|503|529):/i,
    () => ({ title: 'The model is very busy', body: 'This usually clears within a minute or two.' }),
  ],
  [
    /rate_limit|\b429:/i,
    () => ({ title: 'Too many requests at once', body: 'Wait a minute, then try again.' }),
  ],
  [
    /fetch failed|network|terminated|socket|ENOTFOUND|EAI_AGAIN|ECONN|ETIMEDOUT/i,
    name => ({
      title: `${name} couldn't get online`,
      body: 'Check your internet connection, then try again.',
    }),
  ],
  [
    /tool_result|tool_use|messages\.\d+|signature/i,
    name => ({
      title: `${name} lost its place in this chat`,
      body: 'Part of the saved conversation got mixed up. Trying again usually sorts it out.',
    }),
  ],
];

export function explain(text: string, name: string): Explained {
  const rule = RULES.find(([pattern]) => pattern.test(text));
  return {
    title: `${name} couldn't finish this`,
    body: 'It ran into a problem it did not expect. Trying again often works.',
    canRetry: true,
    ...rule?.[1](name, text),
  };
}
