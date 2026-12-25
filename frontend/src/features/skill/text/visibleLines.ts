import type { SkillLineShape } from './shapeLines.ts';

const NEAR = 2;
const LONG = 7;

export type VisiblePart =
  { line: SkillLineShape; order: number } | { hiddenFrom: number; hiddenLines: number };

const isChanged = ({ change }: SkillLineShape) => change !== 'same';

export const readableLines = (lines: SkillLineShape[], showsGone: boolean) =>
  lines.filter(
    ({ text, change }) => (text.trim() || change === 'edited') && (showsGone || change !== 'gone'),
  );

export function visibleParts(lines: SkillLineShape[], opened: number[]): VisiblePart[] {
  const nearChange = lines.map((_, place) =>
    lines.slice(Math.max(0, place - NEAR), place + NEAR + 1).some(isChanged),
  );
  const parts: VisiblePart[] = [];
  let changes = 0;
  for (let place = 0; place < lines.length;) {
    const line = lines[place];
    if (line && nearChange[place]) {
      parts.push({ line, order: isChanged(line) ? changes++ : 0 });
      place++;
      continue;
    }
    const next = nearChange.indexOf(true, place);
    const end = next < 0 ? lines.length : next;
    const quiet = lines.slice(place, end).filter(({ isFence }) => !isFence);
    if (end - place < LONG || opened.includes(place))
      parts.push(...quiet.map(same => ({ line: same, order: 0 })));
    else parts.push({ hiddenFrom: place, hiddenLines: quiet.length });
    place = end;
  }
  return parts;
}
