import { z } from 'zod';

const INTRO = /^(The Bot hit an error: |Claude Code exited: )/;
const answerSchema = z.looseObject({
  message: z.string().optional().catch(undefined),
  error: z.looseObject({ message: z.string().optional() }).optional().catch(undefined),
});

function messageIn(text: string) {
  const start = text.indexOf('{');
  if (start < 0) return text;
  try {
    const { error, message } = answerSchema.parse(JSON.parse(text.slice(start)));
    return error?.message || message || text;
  } catch {
    const cut = /"message"\s*:\s*"((?:[^"\\]|\\.)*)/.exec(text)?.[1];
    return cut === undefined ? text : cut.replace(/\\(.)/g, '$1');
  }
}

export function rawDetails(raw: string) {
  const text = raw.replace(INTRO, '');
  return [
    ['What it said', messageIn(text)],
    ['Code', /\b([45]\d\d):/.exec(text)?.[1]],
    ['Request', /"request_id"\s*:\s*"([^"]+)"/.exec(text)?.[1]],
  ].filter((entry): entry is [string, string] => !!entry[1]);
}
