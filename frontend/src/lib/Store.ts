import { useSyncExternalStore } from 'react';

export function without<Value>(record: Record<string, Value>, key: string) {
  return Object.fromEntries(Object.entries(record).filter(([each]) => each !== key));
}

export class Store<State> {
  #state: State;
  #listeners = new Set<() => void>();

  constructor(state: State) {
    this.#state = state;
  }

  get state() {
    return this.#state;
  }

  protected set(state: State) {
    this.#state = state;
    this.#listeners.forEach(listener => listener());
  }

  subscribe = (listener: () => void) => {
    this.#listeners.add(listener);
    return () => void this.#listeners.delete(listener);
  };
}

export const useStore = <State>(store: Store<State>) =>
  useSyncExternalStore(store.subscribe, () => store.state);
