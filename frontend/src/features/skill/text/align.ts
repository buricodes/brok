export type Step = '=' | '-' | '+';
export type Aligned = [step: Step, text: string];

const LARGEST_TABLE = 9e6;

export function align(before: string[], after: string[]): Aligned[] {
  const shortest = Math.min(before.length, after.length);
  let head = 0;
  while (head < shortest && before[head] === after[head]) head++;
  let tail = 0;
  while (tail < shortest - head && before.at(-1 - tail) === after.at(-1 - tail)) tail++;
  return [
    ...same(before.slice(0, head)),
    ...alignMiddle(before.slice(head, before.length - tail), after.slice(head, after.length - tail)),
    ...same(before.slice(before.length - tail)),
  ];
}

const same = (texts: string[]) => texts.map((text): Aligned => ['=', text]);

function alignMiddle(before: string[], after: string[]): Aligned[] {
  if (before.length * after.length > LARGEST_TABLE)
    return [...before.map((text): Aligned => ['-', text]), ...after.map((text): Aligned => ['+', text])];
  const longest = longestSharedRuns(before, after);
  const steps: Aligned[] = [];
  let old = 0;
  let now = 0;
  while (old < before.length || now < after.length) {
    const gone = before[old];
    const added = after[now];
    if (gone !== undefined && gone === added) {
      steps.push(['=', gone]);
      old++;
      now++;
    } else if (
      gone !== undefined &&
      (added === undefined || longest(old + 1, now) >= longest(old, now + 1))
    ) {
      steps.push(['-', gone]);
      old++;
    } else {
      steps.push(['+', added ?? '']);
      now++;
    }
  }
  return steps;
}

function longestSharedRuns(before: string[], after: string[]) {
  const width = after.length + 1;
  const table = new Uint32Array((before.length + 1) * width);
  const at = (old: number, now: number) => table[old * width + now] ?? 0;
  for (let old = before.length - 1; old >= 0; old--)
    for (let now = after.length - 1; now >= 0; now--)
      table[old * width + now] =
        before[old] === after[now] ? at(old + 1, now + 1) + 1 : Math.max(at(old + 1, now), at(old, now + 1));
  return at;
}
