import { linkedPagesSchema, type LinkedPage, type PullRequest } from '@shared/links.ts';
import { callBrok } from '@/lib/api.ts';
import { Store } from '@/lib/Store.ts';

interface Seen {
  page: LinkedPage | null;
  at: number;
}

const AT_ONCE = 6;
const IS_FRESH_MS = 55_000;
const isUnfinished = ({ state }: PullRequest) => /open|draft/.test(state);

export class LinkedPages extends Store<ReadonlyMap<string, Seen>> {
  #asking = new Set<string>();

  constructor() {
    super(new Map());
  }

  pageOf(link: string) {
    return this.state.get(link)?.page ?? null;
  }

  isKnown = (link: string) => this.state.has(link);

  isOld = (link: string) => {
    const seen = this.state.get(link);
    return !!seen?.page?.pr && isUnfinished(seen.page) && Date.now() - seen.at > IS_FRESH_MS;
  };

  ask(links: string[]) {
    for (let from = 0; from < links.length; from += AT_ONCE)
      void this.#ask(links.slice(from, from + AT_ONCE));
  }

  async #ask(wanted: string[]) {
    const links = [...new Set(wanted)].filter(link => !this.#asking.has(link));
    if (!links.length) return;
    links.forEach(link => this.#asking.add(link));
    const answer = await callBrok('links', { links }, linkedPagesSchema).catch(() => null);
    const pages = new Map(this.state);
    for (const link of links) {
      this.#asking.delete(link);
      const before = pages.get(link);
      if (answer) pages.set(link, { page: answer.seen[link] ?? before?.page ?? null, at: Date.now() });
      else if (!before) pages.set(link, { page: null, at: Date.now() });
    }
    this.set(pages);
  }
}

export const linkedPages = new LinkedPages();
