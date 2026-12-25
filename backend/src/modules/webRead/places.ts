import { allWhere, elementsIn, firstWhere } from './nodes.ts';
import { HIDDEN, textOf } from './words.ts';
import type { FoundPart, PageNode } from './types.ts';

const MOST_PARTS = 60;
const SPARE_PARTS = 4;
const PART_LENGTH = 300;
const ID_LENGTH = 60;
const SKIPPED = ['nav', 'footer'];

const isBody = ({ name }: PageNode) => name === 'body';
const withId = (id?: string) => (node: PageNode) => node.attribs?.id === id;

export function nodeAt(page: PageNode, path?: string): PageNode | null {
  if (!path) return firstWhere(page, isBody) || page;
  const [head, ...steps] = path.split('>');
  let node = firstWhere(page, head === 'body' ? isBody : withId(decodeURIComponent(head!.slice(1))));
  for (const step of steps) {
    if (!node) return null;
    const [tag, position] = step.split(':');
    node = elementsIn(node).filter(({ name }) => name === tag)[+position! - 1] || null;
  }
  return node;
}

export function sigOf({ name, attribs }: PageNode) {
  const classes = (attribs.class || '').trim().split(/\s+/).filter(Boolean).sort();
  const property = attribs.itemprop ? `@${attribs.itemprop}` : '';
  return name + classes.map(one => `.${one}`).join('') + property;
}

export function locate(page: PageNode, path?: string, sig?: string, wasNumber?: boolean): PageNode | null {
  const node = nodeAt(page, path);
  if (!path || !sig || (node && sigOf(node) === sig)) return node;
  const isSpecific = sig.includes('.') || sig.includes('@');
  const alike = isSpecific ? allWhere(page, other => sigOf(other) === sig) : [];
  if (alike.length === 1) return alike[0]!;
  if (!node || alike.length || node.name !== sig.split(/[.@]/)[0]) return null;
  return /\d/.test(textOf(node)) === !!wasNumber ? node : null;
}

const isLastingId = (id?: string) => id && id.length < ID_LENGTH && !/\d{3,}|[:\s]/.test(id);

export function pathOf(page: PageNode, node: PageNode | null) {
  const steps: string[] = [];
  for (let current = node; current && current.type === 'tag'; current = current.parent) {
    const { name, attribs, parent } = current;
    if (isLastingId(attribs.id) && firstWhere(page, withId(attribs.id)) === current)
      return ['#' + encodeURIComponent(attribs.id!), ...steps].join('>');
    if (isBody(current)) return ['body', ...steps].join('>');
    const alike = elementsIn(parent || { children: [] }).filter(sibling => sibling.name === name);
    steps.unshift(`${name}:${alike.indexOf(current) + 1}`);
  }
  return ['body', ...steps].join('>');
}

const hasOwnWords = (node: PageNode) =>
  node.children.some(({ type, data }) => type === 'text' && data.trim());

export function partsOf(page: PageNode, most = MOST_PARTS): FoundPart[] {
  const limit = most * SPARE_PARTS;
  const parts: FoundPart[] = [];
  const seen = new Set<string>();
  const addPart = (node: PageNode, text: string) => {
    if (seen.has(text)) return;
    seen.add(text);
    parts.push({ path: pathOf(page, node), sig: sigOf(node), text, tag: node.name });
  };
  const collect = (node: PageNode) => {
    if (parts.length >= limit) return;
    for (const child of elementsIn(node)) {
      if (HIDDEN.has(child.name) || SKIPPED.includes(child.name)) continue;
      const text = hasOwnWords(child) ? textOf(child).replaceAll('\n', ' ') : null;
      if (text !== null && text.length < PART_LENGTH) addPart(child, text);
      else collect(child);
    }
  };
  collect(nodeAt(page, '')!);
  return parts.slice(0, limit);
}
