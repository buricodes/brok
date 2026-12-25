import { Store } from '@/lib/Store.ts';
import { keepEndInView } from '../../chatPlace.ts';

export class KeptState<State extends object> extends Store<State> {
  change(changes: Partial<State>) {
    this.set({ ...this.state, ...changes });
  }
  show(changes: Partial<State>) {
    keepEndInView(() => this.change(changes));
  }
}

export function keptStates<State extends object>(start: State) {
  const kept = new Map<string, KeptState<State>>();
  return (id: string, first: () => Partial<State> = () => ({})) => {
    const known = kept.get(id);
    if (known) return known;
    const created = new KeptState<State>({ ...start, ...first() });
    kept.set(id, created);
    return created;
  };
}
