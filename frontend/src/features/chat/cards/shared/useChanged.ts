import { useState } from 'react';

export function useChanged(value: unknown) {
  const [first] = useState(value);
  return value !== first;
}
