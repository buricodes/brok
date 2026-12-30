import { useEffect, useState } from 'react';

const MOST = 12;
const keyOf = (name: string) => `brok.count.${name}`;

function countFor(name: string, usual: number) {
  const saved = localStorage.getItem(keyOf(name));
  const count = saved === null ? usual : Number(saved);
  return Number.isInteger(count) && count >= 0 ? Math.min(count, MOST) : usual;
}

export function useRememberedCount(name: string, usual: number, count: number | undefined) {
  const [remembered] = useState(() => countFor(name, usual));
  useEffect(() => {
    if (count !== undefined) localStorage.setItem(keyOf(name), String(count));
  }, [name, count]);
  return remembered;
}
