import { kidsOf } from './mainPart.ts';
import type { PageNode } from './types.ts';

const MARKS: Record<string, string> = {
  StrongStyleGroup: '**',
  EmphasisStyleGroup: '*',
  CodeStyleGroup: '`',
  DeleteStyleGroup: '~~',
};
const INLINE_ROLES = new Set(['StaticText', 'Link', 'Image', 'CheckBox', 'ListMarker']);
const SAFE_LINK = /^(https?:|mailto:)/i;
const FILE_NAME = /^\/|\.(svg|png|jpe?g|gif|webp|avif)\b/i;
const GAP = 2;
const SAME_LINE = 0.5;

export const isInline = (node: PageNode): boolean =>
  INLINE_ROLES.has(node.role) || !!MARKS[node.kind || ''] || /StyleGroup$/.test(node.kind || '');

const HUGS_WITHIN = 2;

function hugsItsWords({ role, kind, box, kids = [] }: PageNode) {
  if (role !== 'Group' || kind || !box || !kids.length || !kids.every(kid => isInline(kid) && kid.box))
    return false;
  const left = Math.min(...kids.map(kid => kid.box![0]));
  const right = Math.max(...kids.map(kid => kid.box![0] + kid.box![2]));
  return Math.abs(box[2] - (right - left)) <= HUGS_WITHIN;
}

export function inlineAmong(siblings: PageNode[]): (node: PageNode) => boolean {
  const hasWords = siblings.some(node => isInline(node) && !!plainText(node).trim());
  return node => isInline(node) || (hasWords && hugsItsWords(node));
}

const trimLines = (text: string) =>
  text.includes('\n')
    ? text
        .split('\n')
        .map((line, at, all) =>
          (at ? line.trimStart() : line)[at < all.length - 1 ? 'trimEnd' : 'toString'](),
        )
        .join('\n')
    : text;

const escapeText = (text: string) =>
  text
    .replace(/[\\*`]/g, '\\$&')
    .replace(/\](?=\()/g, '\\]')
    .replace(/<(?=[a-z/!])/gi, '\\<');

export const plainText = (node: PageNode): string =>
  node.role === 'StaticText' ? node.text || '' : kidsOf(node).map(plainText).join('');

const forLink = (url: string) => url.replace(/\(/g, '%28').replace(/\)/g, '%29').replace(/\s/g, '%20');

const aroundWords = (text: string, mark: string) =>
  text.trim() ? text.replace(text.trim(), words => `${mark}${words}${mark}`) : text;

const meetAsWords = (written: string, text: string) =>
  /[\p{L}\p{N}]$/u.test(written) && /^[\p{L}\p{N}]/u.test(text);

function betweenTwo(one: PageNode | undefined, next: PageNode, areWords: boolean) {
  if (!one?.box || !next.box) return '';
  const [left, top, width, height] = one.box;
  const [nextLeft, nextTop, , nextHeight] = next.box;
  const isInView = height > 0 && nextHeight > 0;
  if (isInView && nextTop >= top + height - nextHeight * SAME_LINE) return '\n';
  if (!isInView && !areWords) return '';
  if (!isInView && nextLeft <= left) return '\n';
  return nextLeft - (left + width) > GAP ? ' ' : '';
}

export class Inline {
  readonly #page: string;

  constructor(page = '') {
    this.#page = page.replace(/#.*$/, '');
  }

  write(nodes: PageNode[]): string {
    let written = '';
    let last: PageNode | undefined;
    for (const node of nodes) {
      const text = this.#one(node);
      if (!text) continue;
      const isApart = /\s$/.test(written) || /^\s/.test(text);
      written += (isApart ? '' : betweenTwo(last, node, meetAsWords(written, text))) + text;
      last = node;
    }
    return written;
  }

  #one(node: PageNode): string {
    if (node.role === 'StaticText') return trimLines(escapeText(node.text || ''));
    if (node.role === 'ListMarker' || node.role === 'Button') return '';
    if (node.role === 'Link') return this.#link(node);
    if (node.role === 'Image') return this.#picture(node);
    if (node.role === 'CheckBox') return node.level ? '[x] ' : '[ ] ';
    const mark = MARKS[node.kind || ''];
    if (mark === '`') return aroundWords(plainText(node), mark);
    const inside = this.write(kidsOf(node));
    return mark ? aroundWords(inside, mark) : inside;
  }

  #link(node: PageNode) {
    const words = (this.write(kidsOf(node)).trim() || escapeText(node.about || node.title || '')).replace(
      /\s+/g,
      ' ',
    );
    const url = node.url || '';
    const isHere = !!this.#page && url.replace(/#.*$/, '') === this.#page && url.includes('#');
    if (!words || !SAFE_LINK.test(url) || isHere || words.startsWith('![')) return words;
    const label = words.includes('](') ? words : words.replace(/(?<!\\)[[\]]/g, '\\$&');
    return `[${label}](${forLink(url)})`;
  }

  #picture({ about, title, url = '' }: PageNode) {
    const name = (about || title || '').replace(/\s+/g, ' ').trim();
    if (!name || FILE_NAME.test(name)) return '';
    return /^https?:/i.test(url)
      ? `![${escapeText(name)}](${forLink(url)})`
      : `*(Picture: ${escapeText(name)})*`;
  }
}
