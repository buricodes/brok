import type { FoundLink, PostLink } from './types.ts';

const TEST_SITE = process.env.BROK_X_TEST || '';
const SNOWFLAKE_START = 1288834974657;

export const IS_TEST = !!TEST_SITE;
export const BASE = TEST_SITE || 'https://x.com';
export const HOSTS = TEST_SITE
  ? ['x.com', new URL(TEST_SITE).hostname]
  : ['x.com', 'www.x.com', 'twitter.com'];

export const postUrl = (handle: string | undefined, id: string) => `${BASE}/${handle || 'i'}/status/${id}`;

export function parsePostLink(link: unknown): PostLink | null {
  try {
    const url = new URL(String(link));
    if (!HOSTS.includes(url.hostname.replace(/^mobile\./, ''))) return null;
    const match = url.pathname.match(/^\/(\w{1,20})\/status\/(\d{5,25})(?:\/|$)/);
    return match ? { handle: match[1]!, id: match[2]!, url: postUrl(match[1]!, match[2]!) } : null;
  } catch {
    return null;
  }
}

export function postLinksIn(text: unknown) {
  const found = new Map<string, FoundLink>();
  for (const match of String(text || '').matchAll(/https?:\/\/[^\s)\]>"'`]+/g)) {
    const post = parsePostLink(match[0]);
    if (post) found.set(post.id, { ...post, index: match.index });
  }
  return [...found.values()];
}

export const postedAt = (id: string) =>
  /^\d{17,20}$/.test(id) ? Number(BigInt(id) >> 22n) + SNOWFLAKE_START : 0;

const ENTITIES: Record<string, string> = {
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  mdash: '\u2014',
  amp: '&',
};
export const htmlToText = (html: unknown) =>
  String(html)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(?:#(\d+)|(lt|gt|quot|apos|nbsp|mdash|amp));/g, (_, code, name) =>
      name ? ENTITIES[name]! : String.fromCodePoint(Math.min(Number(code), 0x10ffff)),
    )
    .trim();

export async function lookUpPost(url: string) {
  const service = TEST_SITE || 'https://publish.twitter.com';
  try {
    const response = await fetch(`${service}/oembed?omit_script=1&dnt=1&url=${encodeURIComponent(url)}`, {
      signal: AbortSignal.timeout(5000),
    });
    const { author_name: name = '', html = '' } = (await response.json()) as {
      author_name?: string;
      html?: string;
    };
    const paragraph = /<p[^>]*>([\s\S]*?)<\/p>/.exec(html)?.[1] || '';
    return { name: htmlToText(name).slice(0, 60), text: htmlToText(paragraph).slice(0, 600) };
  } catch {
    return { name: '', text: '' };
  }
}
