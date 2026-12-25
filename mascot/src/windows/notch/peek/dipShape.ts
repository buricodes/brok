export const NOTCH_HEIGHT = 34;
export const SLOPE = 46;

const CORNER = 14 * 1.28;
const BEND = CORNER * 0.36;
const LEAST_DEPTH = 0.2;

const px = (number: number) => number.toFixed(2);

export interface DipPlace {
  middle: number;
  width: number;
  center: number;
  dipWidth: number;
  depth: number;
}

function dipEdge(depth: number, left: number, right: number) {
  const low = px(NOTCH_HEIGHT + depth);
  const top = px(NOTCH_HEIGHT);
  const half = SLOPE / 2;
  const down = `C${px(right + half)} ${top} ${px(right + half)} ${low} ${px(right)} ${low}`;
  const up = `C${px(left - half)} ${low} ${px(left - half)} ${top} ${px(left - SLOPE)} ${top}`;
  return `H${px(right + SLOPE)}${down}H${px(left)}${up}`;
}

export function dipShape({ middle, width, center, dipWidth, depth }: DipPlace) {
  const left = middle - width / 2;
  const right = middle + width / 2;
  const top = px(NOTCH_HEIGHT);
  const corner = px(NOTCH_HEIGHT - CORNER);
  const bend = px(NOTCH_HEIGHT - BEND);
  const dip = depth > LEAST_DEPTH ? dipEdge(depth, center - dipWidth / 2, center + dipWidth / 2) : '';
  return [
    `M${px(left - 12)} 0H${px(right + 12)}`,
    `C${px(right + 4)} 0 ${px(right)} 4 ${px(right)} 12V${corner}`,
    `C${px(right)} ${bend} ${px(right - BEND)} ${top} ${px(right - CORNER)} ${top}`,
    dip,
    `H${px(left + CORNER)}C${px(left + BEND)} ${top} ${px(left)} ${bend} ${px(left)} ${corner}`,
    `V12C${px(left)} 4 ${px(left - 4)} 0 ${px(left - 12)} 0Z`,
  ].join('');
}
