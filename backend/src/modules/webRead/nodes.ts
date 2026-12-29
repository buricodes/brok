import { DomHandler, Parser } from 'htmlparser2';
import type { PageNode } from './types.ts';

type Test = (node: PageNode) => boolean;

const DEEPEST = 500;
const PIECE = 2048;

class ShallowHandler extends DomHandler {
  get isTooDeep() {
    return this.tagStack.length > DEEPEST;
  }
}

export function parse(html: string) {
  const handler = new ShallowHandler();
  const parser = new Parser(handler);
  for (let place = 0; place < html.length && !handler.isTooDeep; place += PIECE)
    parser.write(html.slice(place, place + PIECE));
  parser.end();
  return handler.root as unknown as PageNode;
}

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
