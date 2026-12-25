import { useState } from 'react';

export function useHasChanged(value: string) {
  const [first] = useState(value);
  return value !== first;
}
