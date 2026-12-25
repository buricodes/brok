import { useEffect, useState } from 'react';

const NEW_MS = 5000;
const seen = new Set<string>();

export function useIsNew(rowId: string, writtenAt = 0, seenAfterMs: number) {
  const [isNew, setIsNew] = useState(() => Date.now() - writtenAt < NEW_MS && !seen.has(rowId));
  useEffect(() => {
    if (!isNew) return;
    const timer = setTimeout(() => {
      seen.add(rowId);
      setIsNew(false);
    }, seenAfterMs);
    return () => clearTimeout(timer);
  }, [isNew, rowId, seenAfterMs]);
  return isNew;
}
