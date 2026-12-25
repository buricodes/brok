import { Store } from '@/lib/Store.ts';

const KEPT_AS = 'brokNoPreview';
const MOST_KEPT = 300;

const nameOf = (rowId: string, link: string) => `${rowId} ${link}`;

function readKept(): string[] {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEPT_AS) ?? '[]');
    return Array.isArray(kept) ? kept.filter(name => typeof name === 'string') : [];
  } catch {
    return [];
  }
}

export class HiddenPreviews extends Store<ReadonlySet<string>> {
  constructor() {
    super(new Set(readKept()));
  }

  has = (rowId: string, link: string) => this.state.has(nameOf(rowId, link));

  hide(rowId: string, link: string) {
    this.#keep([...this.state, nameOf(rowId, link)]);
  }

  showAll(rowId: string) {
    this.#keep([...this.state].filter(name => !name.startsWith(`${rowId} `)));
  }

  #keep(names: string[]) {
    localStorage.setItem(KEPT_AS, JSON.stringify(names.slice(-MOST_KEPT)));
    this.set(new Set(names));
  }
}

export const hiddenPreviews = new HiddenPreviews();
