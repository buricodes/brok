import { firstWhere } from './nodes.ts';
import type { PageNode } from './types.ts';

const TITLE_LENGTH = 120;
export const HIDDEN = new Set(
  'script style noscript template svg head iframe object canvas select'.split(' '),
);
const INLINE = new Set(
  'a abbr b bdi bdo cite code data del em font i ins kbd label mark q s small span strong sub sup time u var wbr'.split(
    ' ',
  ),
);

export const tidy = (text: unknown) =>
  String(text)
    .replace(/[\u200b-\u200d\u2060\ufeff\u00ad]/g, '')
    .split('\n')
    .map(line => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');

const isHidden = ({ name, attribs }: PageNode) =>
  HIDDEN.has(name) || 'hidden' in attribs || /display:\s*none/i.test(attribs.style || '');

function rawText(node: PageNode): string {
  if (node.type === 'text') return node.data.replace(/\s+/g, ' ');
  if (node.type === 'root') return node.children.map(rawText).join('');
  if (node.type !== 'tag' || isHidden(node)) return '';
  if (node.name === 'br') return '\n';
  const text = node.children.map(rawText).join('');
  return INLINE.has(node.name) ? text : `\n${text}\n`;
}

export const textOf = (node: PageNode | null) => tidy(rawText(node!));

export function titleOf(page: PageNode) {
  const shared = firstWhere(page, ({ name, attribs }) => name === 'meta' && attribs.property === 'og:title')
    ?.attribs.content;
  const title = firstWhere(page, ({ name }) => name === 'title');
  const words = shared || (title?.children || []).map(({ data }) => data || '').join('');
  return tidy(words).replaceAll('\n', ' ').slice(0, TITLE_LENGTH);
}

export const asksPassword = (page: PageNode) =>
  !!firstWhere(page, ({ name, attribs }) => name === 'input' && attribs.type === 'password');
