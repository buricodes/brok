import { readText } from '@/lib/formattedText/readText.ts';
import type { Block, Inline } from '@/lib/formattedText/types.ts';

const PULL_REQUEST = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+/;
const MOST_LINKS = 3;
const MOST_KEPT = 400;
const kept = new Map<string, string[]>();

export const isPullRequest = (link: string) => PULL_REQUEST.test(link);

function linksOfWords(part: Inline): string[] {
  if (typeof part === 'string' || !('content' in part)) return [];
  const inside = part.content.flatMap(linksOfWords);
  return part.kind === 'link' ? [part.address, ...inside] : inside;
}

function wordsOf(block: Block): Inline[] {
  switch (block.kind) {
    case 'heading':
    case 'quote':
      return block.content;
    case 'list':
      return block.items.flat();
    case 'paragraph':
      return block.lines.flat();
    default:
      return [];
  }
}

function plainLink(address: string) {
  if (!URL.canParse(address)) return [];
  const { href } = new URL(address);
  if (!href.startsWith('http')) return [];
  return [PULL_REQUEST.exec(href)?.[0] ?? href.replace(/#.*$/, '')];
}

function findLinks(text: string) {
  const found = readText(text).flatMap(wordsOf).flatMap(linksOfWords).flatMap(plainLink);
  const links = [...new Set(found)];
  const others = links.filter(link => !isPullRequest(link));
  return [
    ...links.filter(isPullRequest).slice(0, MOST_LINKS),
    ...(others.length <= MOST_LINKS ? others : []),
  ];
}

export function linksIn(text: string) {
  const known = kept.get(text);
  if (known) return known;
  const links = findLinks(text);
  const [oldest] = kept.keys();
  if (kept.size > MOST_KEPT && oldest !== undefined) kept.delete(oldest);
  kept.set(text, links);
  return links;
}
