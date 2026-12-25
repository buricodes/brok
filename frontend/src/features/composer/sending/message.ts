import type { Spot } from '@shared/composer.ts';
import { isFile, type Thing } from '../composer.ts';

export function spotInWords({ app, role, label }: Spot) {
  const kind = role ? role.toLowerCase() : '';
  const thing = label ? `${kind && `${kind} `}“${label}”` : kind || 'this';
  return `${thing} in ${app}`;
}

export function messageOf(agentId: string, words: string, things: Thing[]) {
  const quotes = things.flatMap(thing =>
    'quote' in thing ? [`> ${thing.quote.who}: ${thing.quote.text}`] : [],
  );
  const spots = things.flatMap(thing => ('spot' in thing ? [spotInWords(thing.spot)] : []));
  const said = spots.length ? `${words}${words ? '\n\n' : ''}(Pointing at ${spots.join('; ')})` : words;
  return {
    agentId,
    text: quotes.length ? `${quotes.join('\n>\n')}\n\n${said}` : said,
    attachments: things.filter(isFile).flatMap(({ path, name }) => (path ? [{ path, name }] : [])),
  };
}
