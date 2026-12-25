export interface TestCounts {
  passed: number;
  failed: number;
  names: string[];
}

const MOST_NAMES = 3;
const numberIn = (text: string, pattern: RegExp) => Number(pattern.exec(text)?.[1] ?? 0);

function countsIn(text: string) {
  const summary = /Tests:\s+(?:(\d+) failed, )?(?:\d+ skipped, )?(\d+) passed/.exec(text);
  if (summary) return { passed: Number(summary[2]), failed: Number(summary[1] ?? 0) };
  return {
    passed: numberIn(text, /# pass\s+(\d+)/) || numberIn(text, /(\d+)\s+(?:passed|passing)\b/i),
    failed: numberIn(text, /# fail\s+(\d+)/) || numberIn(text, /(\d+)\s+(?:failed|failing)\b/i),
  };
}

export function testCountsIn(text = ''): TestCounts | null {
  const counts = countsIn(text);
  if (!counts.passed && !counts.failed) return null;
  const failing = [...text.matchAll(/(?:✗|✕|×|✖|FAIL|not ok \d+ -)\s+(.{4,90})/g)];
  const names = new Set(failing.map(([, name = '']) => name.trim()));
  return { ...counts, names: [...names].slice(0, MOST_NAMES) };
}

const MOST_CELLS = 160;

export function stripOf({ passed, failed }: TestCounts) {
  const total = passed + failed;
  const cells = Math.min(total, MOST_CELLS);
  const red = Math.max(failed ? 1 : 0, Math.round((failed / total) * cells));
  const places = new Set(
    Array.from({ length: red }, (_, place) => Math.floor(((place + 0.5) * cells) / red)),
  );
  return Array.from({ length: cells }, (_, place) => places.has(place));
}
