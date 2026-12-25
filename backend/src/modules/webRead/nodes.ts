import { parseDocument } from 'htmlparser2';
import type { PageNode } from './types.ts';

type Test = (node: PageNode) => boolean;

export const parse = (html: string) => parseDocument(html) as unknown as PageNode;

export const elementsIn = (node: Pick<PageNode, 'children'>) =>
  (node.children || []).filter(({ type }) => type === 'tag' || type === 'script' || type === 'style');

export function firstWhere(node: PageNode, test: Test): PageNode | null {
  for (const child of elementsIn(node)) {
    if (test(child)) return child;
    const inside = firstWhere(child, test);
    if (inside) return inside;
  }
  return null;
}

export function allWhere(node: PageNode, test: Test, found: PageNode[] = []) {
  for (const child of elementsIn(node)) {
    if (test(child)) found.push(child);
    allWhere(child, test, found);
  }
  return found;
}
