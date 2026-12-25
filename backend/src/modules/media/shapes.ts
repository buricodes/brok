import type { MediaRequest, Shape } from './types.ts';

const CLEARLY_LONGER = 1.2;

export const RATIO: Record<Shape, string> = { square: '1:1', landscape: '16:9', portrait: '9:16' };

function shapeOfSize(width: number, height: number): Shape {
  if (width > height * CLEARLY_LONGER) return 'landscape';
  return height > width * CLEARLY_LONGER ? 'portrait' : 'square';
}

export function shapeOf({ aspect, width, height }: MediaRequest): Shape | null {
  const asked = String(aspect || '').toLowerCase();
  if (asked.includes('land') || asked === '16:9' || asked === 'wide') return 'landscape';
  if (asked.includes('port') || asked === '9:16' || asked === 'tall') return 'portrait';
  if (width && height) return shapeOfSize(width, height);
  return asked ? 'square' : null;
}
