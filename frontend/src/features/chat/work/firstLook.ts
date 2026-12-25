import { useEffect, useState } from 'react';

const seen = new Set<string>();

export function useFirstLook(name: string) {
  const [isFirst, setIsFirst] = useState(() => !seen.has(name));
  useEffect(() => void seen.add(name), [name]);
  return [isFirst, () => setIsFirst(false)] as const;
}
