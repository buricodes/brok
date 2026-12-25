import { useState } from 'react';

export function useNewIds(ids: string[]) {
  const [known] = useState(() => new Set(ids));
  return (id: string) => !known.has(id);
}
