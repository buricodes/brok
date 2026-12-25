import type { ComparedLine } from './compareText.ts';

export interface SkillLineShape extends ComparedLine {
  place: number;
  isFence: boolean;
  isCode: boolean;
  heading: number;
  mark: string;
  depth: number;
  markLength: number;
}

const FENCE = /^\s*(```|~~~)/;
const HEADING = /^(#{1,6})\s+/;
const POINT = /^(\s*)([-*•]|\d+[.)])\s+/;
const DEEPEST = 4;
const PLAIN = { isFence: false, isCode: false, heading: 0, mark: '', depth: 0, markLength: 0 };

export function shapeLines(lines: ComparedLine[]): SkillLineShape[] {
  let isInCode = false;
  return lines.map((line, place) => {
    const plain = { ...line, ...PLAIN, place };
    if (FENCE.test(line.text)) {
      if (line.change !== 'gone') isInCode = !isInCode;
      return { ...plain, isFence: true };
    }
    return isInCode ? { ...plain, isCode: true } : { ...plain, ...markOf(line.text) };
  });
}

function markOf(text: string) {
  const heading = HEADING.exec(text);
  if (heading) return { heading: heading[1]?.length ?? 0, markLength: heading[0].length };
  const point = POINT.exec(text);
  if (!point) return {};
  const [whole, indent = '', sign = ''] = point;
  return {
    depth: Math.min(DEEPEST, Math.floor(indent.replace(/\t/g, '  ').length / 2)),
    mark: /\d/.test(sign) ? sign.replace(')', '.') : '•',
    markLength: whole.length,
  };
}
