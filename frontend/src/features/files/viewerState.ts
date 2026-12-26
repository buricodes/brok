import { useState } from 'react';

export type ChosenState = 'none' | 'some' | 'all';

export function useChosen() {
  const [chosen, setChosen] = useState<ReadonlySet<number>>(new Set());
  function stateOf(ids: number[]): ChosenState {
    const count = ids.filter(id => chosen.has(id)).length;
    if (!count) return 'none';
    return count === ids.length ? 'all' : 'some';
  }
  function toggle(ids: number[]) {
    const next = new Set(chosen);
    const isAdding = stateOf(ids) !== 'all';
    for (const id of ids) {
      if (isAdding) next.add(id);
      else next.delete(id);
    }
    setChosen(next);
  }
  return { ids: [...chosen], stateOf, toggle };
}

const PART = 200;

export function useShownPart<Item>(items: Item[]) {
  const [count, setCount] = useState(PART);
  return {
    shown: items.slice(0, count),
    left: Math.max(0, items.length - count),
    showMore: () => setCount(count + PART * 2),
  };
}
