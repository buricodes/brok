export const SLOPE = 58;
const LEAST_DEPTH = 0.2;

const px = (number: number) => number.toFixed(2);

export interface DropPlace {
  center: number;
  width: number;
  depth: number;
  top: number;
  barHeight: number;
}

export function dropShape({ center, width, depth, top: from, barHeight }: DropPlace) {
  if (depth < LEAST_DEPTH) return '';
  const top = px(Math.max(-4, Math.min(barHeight, from)) - 0.5);
  const low = px(barHeight + depth);
  const half = SLOPE / 2;
  const past = center + width / 2 + SLOPE - innerWidth + 6;
  const edge = Math.max(0, Math.min(1, past / (SLOPE * 0.2)));
  const left = center - width / 2;
  const right = center + width / 2 + edge * SLOPE;
  return [
    `M${px(left - SLOPE)} ${top}H${px(right + SLOPE)}`,
    `C${px(right + half)} ${top} ${px(right + half)} ${low} ${px(right)} ${low}H${px(left)}`,
    `C${px(left - half)} ${low} ${px(left - half)} ${top} ${px(left - SLOPE)} ${top}Z`,
  ].join('');
}
