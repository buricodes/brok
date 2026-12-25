import type { BrainMap, BrainNode, LinkKind } from '@shared/brain.ts';

export interface Star extends BrainNode {
  x: number;
  y: number;
  speedX: number;
  speedY: number;
  links: number;
  bornAt: number;
}
export interface Thread {
  from: Star;
  to: Star;
  kind: LinkKind;
}

const BOT_RING = 240;
const NEARBY = 60;
const PLACING_ROUNDS = 4;

const nearby = (middle: number) => middle + (Math.random() - 0.5) * NEARBY;

export class Graph {
  stars: Star[] = [];
  threads: Thread[] = [];
  #byId = new Map<string, Star>();
  #neighbours = new Map<string, Star[]>();

  find = (id: string) => this.#byId.get(id);
  neighboursOf = (id: string) => this.#neighbours.get(id) ?? [];

  take({ nodes, links }: BrainMap) {
    const isFirst = !this.#byId.size;
    const old = this.#byId;
    const unplaced = new Set<Star>();
    const bots = nodes.filter(node => node.type === 'bot');
    this.stars = nodes.map(node => {
      const known = old.get(node.id);
      if (known) return Object.assign(known, node);
      const bornAt = isFirst ? 0 : performance.now();
      const star = { ...node, x: 0, y: 0, speedX: 0, speedY: 0, links: 0, bornAt };
      if (node.type !== 'bot') unplaced.add(star);
      else if (!node.main) {
        const angle = (bots.indexOf(node) / bots.length) * Math.PI * 2;
        Object.assign(star, { x: Math.cos(angle) * BOT_RING, y: Math.sin(angle) * BOT_RING });
      }
      return star;
    });
    this.#byId = new Map(this.stars.map(star => [star.id, star]));
    this.#connect(links);
    this.#placeNew(unplaced);
  }

  #connect(links: BrainMap['links']) {
    this.#neighbours = new Map(this.stars.map(star => [star.id, []]));
    this.threads = links.flatMap(({ source, target, kind }) => {
      const from = this.find(source);
      const to = this.find(target);
      return from && to ? [{ from, to, kind }] : [];
    });
    for (const { from, to } of this.threads) {
      this.#neighbours.get(from.id)?.push(to);
      this.#neighbours.get(to.id)?.push(from);
    }
    for (const star of this.stars) star.links = this.neighboursOf(star.id).length;
  }

  #placeNew(unplaced: Set<Star>) {
    for (let round = 1; round <= PLACING_ROUNDS; round++)
      for (const star of this.stars) {
        if (!unplaced.has(star)) continue;
        const placed = this.neighboursOf(star.id).find(other => !unplaced.has(other));
        if (!placed && round < PLACING_ROUNDS) continue;
        star.x = nearby(placed?.x ?? 0);
        star.y = nearby(placed?.y ?? 0);
        unplaced.delete(star);
      }
  }
}
