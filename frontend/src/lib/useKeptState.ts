import { useState } from 'react';

const kept = new Map<string, unknown>();

export function useKeptState<Value>(name: string | undefined, initial: Value) {
  const [value, setValue] = useState(() =>
    name !== undefined && kept.has(name) ? (kept.get(name) as Value) : initial,
  );
  function change(next: Value) {
    if (name !== undefined) kept.set(name, next);
    setValue(next);
  }
  return [value, change] as const;
}
