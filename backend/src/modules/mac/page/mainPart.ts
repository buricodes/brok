import type { PageNode } from './types.ts';

const MOST_OF_IT = 0.5;
const FURNITURE = new Set(['LandmarkBanner', 'LandmarkContentInfo']);

export const kidsOf = ({ kids = [] }: PageNode) => kids;

function findAll(node: PageNode, isWanted: (node: PageNode) => boolean): PageNode[] {
  const found = kidsOf(node).flatMap(kid => findAll(kid, isWanted));
  return isWanted(node) ? [node, ...found] : found;
}

const sizeOf = (node: PageNode): number =>
  node.role === 'StaticText'
    ? (node.text || '').trim().length
    : kidsOf(node).reduce((sum, kid) => sum + sizeOf(kid), 0);

const hasTitle = (node: PageNode) =>
  findAll(node, ({ role, level }) => role === 'Heading' && level === 1).length > 0;

const mayBeMain = (node: PageNode) =>
  node.role === 'WebArea' || (node.kind === 'LandmarkMain' && hasTitle(node));

export function mainPart(root: PageNode): PageNode {
  const inside = kidsOf(root).flatMap(kid => findAll(kid, mayBeMain));
  const least = sizeOf(root) * MOST_OF_IT;
  const main = least && inside.find(node => sizeOf(node) >= least);
  return main ? mainPart(main) : root;
}

export const isFurniture = (node: PageNode) =>
  node.kind === 'LandmarkNavigation' ||
  (FURNITURE.has(node.kind || '') && !findAll(node, ({ role }) => role === 'Heading').length);

export const closedParts = (root: PageNode): string[] => [
  ...new Set(
    findAll(root, ({ open }) => open === false)
      .map(({ title, about }) => (title || about || '').replace(/\s+/g, ' ').trim())
      .filter(Boolean),
  ),
];
