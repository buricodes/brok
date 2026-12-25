const PADDING = 0.006;
const percent = (share: number) => `${(share * 100).toFixed(2)}%`;

export interface Place {
  x?: number;
  y?: number;
  w?: number;
  h?: number;
}

export const boxOf = ({ x = 0, y = 0, w = 0, h = 0 }: Place) => ({
  left: percent(x),
  top: percent(y),
  width: percent(w),
  height: percent(h),
});

export function frameAround(part: Place | undefined) {
  if (!part) return { left: '.6%', top: '1%', width: '98.8%', height: '98%' };
  const { x = 0, y = 0, w = 0, h = 0 } = part;
  return {
    left: percent(Math.max(0.002, x - PADDING)),
    top: percent(Math.max(0.003, y - PADDING * 1.6)),
    width: percent(Math.min(0.996 - x + PADDING, w + PADDING * 2)),
    height: percent(h + PADDING * 3.2),
  };
}

export const withoutScheme = (address: string) => address.replace(/^https?:\/\/(www\.)?/, '');
