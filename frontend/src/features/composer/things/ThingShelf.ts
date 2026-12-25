import { Store, without } from '@/lib/Store.ts';
import type { FileThing, Thing } from '../composer.ts';

const NOTHING: Thing[] = [];

export class ThingShelf extends Store<Record<string, Thing[]>> {
  #latestId = 0;

  constructor() {
    super({});
  }

  of = (botId: string) => this.state[botId] ?? NOTHING;

  put(botId: string, things: Thing[]) {
    const numbered = things.map(thing => (thing.id ? thing : { ...thing, id: this.nextId() }));
    this.set(numbered.length ? { ...this.state, [botId]: numbered } : without(this.state, botId));
  }

  nextId = () => ++this.#latestId;

  find = (id: number) =>
    Object.values(this.state)
      .flat()
      .find(thing => thing.id === id);

  change(id: number, change: Partial<FileThing>) {
    this.#edit(id, things => things.map(thing => (thing.id === id ? { ...thing, ...change } : thing)));
  }

  drop(id: number) {
    this.#edit(id, things => things.filter(thing => thing.id !== id));
  }

  #edit(id: number, edit: (things: Thing[]) => Thing[]) {
    const [botId, things] =
      Object.entries(this.state).find(([, kept]) => kept.some(thing => thing.id === id)) ?? [];
    if (botId !== undefined && things) this.put(botId, edit(things));
  }
}
