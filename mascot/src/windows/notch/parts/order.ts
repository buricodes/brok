import type { CSSProperties } from 'react';

export const nth = (place: number) => ({ '--d': place }) as CSSProperties;
