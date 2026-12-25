import type { LinkKind, MapLink, MapNode } from '../types.ts';

export type MapDraft = ReturnType<typeof startMap>;

export function startMap(main: string | undefined) {
  const nodes: MapNode[] = [];
  const links: MapLink[] = [];
  const known = new Set<string>();

  function add(node: MapNode) {
    if (!known.has(node.id)) {
      known.add(node.id);
      nodes.push(node);
    }
    return node.id;
  }

  function link(from: string | undefined, to: string | undefined, kind: LinkKind = 'leaf') {
    if (from && to && from !== to) links.push({ source: from, target: to, kind });
  }

  function addHub(key: string, name: string, owner: string | undefined, detail: string) {
    const id = `hub:${key}`;
    if (known.has(id)) return id;
    add({ id, type: 'hub', name, detail, quiet: /^(routines|tasks):/.test(key) });
    link(owner || main, id, 'hub');
    return id;
  }

  return { main, nodes, links, add, link, addHub };
}
