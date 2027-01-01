import { decide, noteLinksIn, Tricks } from '../approvals/index.ts';
import { asksPassword, get, parse, textOf, tidy, titleOf } from '../webRead/index.ts';

const LONGEST = 30_000;
const HARDLY_ANY_WORDS = 200;
const IS_FILE = /^(image|audio|video|font)\/|^application\/(pdf|zip|octet-stream)/i;
const ALMOST_EMPTY =
  'There is hardly any text in what the site sends. It may build its page with scripts or want a sign in: open it in a browser if you need more.';

function wordsOf(type: string, given: string) {
  const isMarkup = /html|xml/i.test(type) || given.trimStart().startsWith('<');
  if (!isMarkup) return { title: '', text: given, needsSignIn: false };
  const page = parse(given);
  return { title: titleOf(page), text: tidy(textOf(page)), needsSignIn: asksPassword(page) };
}

export async function readLink(agentId: string, { url }: { url?: unknown }) {
  const link = String(url || '').trim();
  const decision = await decide(agentId, 'WebFetch', { url: link });
  if (decision.behavior === 'deny') throw new Error(decision.message);
  const page = await get(link);
  if (IS_FILE.test(page.type)) return `That link is a file (${page.type}), not a page.`;
  const { title, text, needsSignIn } = wordsOf(page.type, page.text);
  const whole = Tricks.clean(agentId, 'WebFetch', { url: page.url }, text);
  noteLinksIn(agentId, page.url);
  return [
    `${page.url} (answer ${page.status})`,
    title && `Title: ${title}`,
    (needsSignIn || text.length < HARDLY_ANY_WORDS) && ALMOST_EMPTY,
    whole.slice(0, LONGEST),
    whole.length > LONGEST && `[Cut here: ${whole.length - LONGEST} more characters]`,
  ]
    .filter(Boolean)
    .join('\n');
}
