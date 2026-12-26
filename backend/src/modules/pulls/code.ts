import type { CodeLine, PullFile } from '../../../../shared/pullWatch.ts';
import type { GitHubFile } from './types.ts';

const HUNK = /^@@ -(\d+)(?:,\d+)? \+(\d+)/;
const MADE_BY_TOOLS =
  /(^|\/)(package-lock\.json|[^/]*\.lock|pnpm-lock\.yaml|go\.sum|dist\/.*|[^/]*\.(snap|map|min\.\w+|svg))$/i;
const LONGEST_LINE = 200;
const MOST_CHANGED = 6;
const MOST_IN_FILE = 60;
const MOST_FILES = 60;

export function linesOf(patch = ''): CodeLine[] {
  let [before, after] = [0, 0];
  const lines: CodeLine[] = [];
  for (const line of patch.split('\n')) {
    const hunk = HUNK.exec(line);
    if (hunk) [before, after] = [Number(hunk[1]), Number(hunk[2])];
    else if (line.startsWith('-')) lines.push(lineOf('old', before++, line));
    else if (line.startsWith('+')) lines.push(lineOf('new', after++, line));
    else if (line.startsWith(' ')) {
      lines.push(lineOf('same', after++, line));
      before++;
    }
  }
  return lines;
}
const lineOf = (kind: CodeLine['kind'], number: number, line: string): CodeLine => ({
  kind,
  number,
  text: line.length > LONGEST_LINE + 1 ? `${line.slice(1, LONGEST_LINE + 1)}…` : line.slice(1),
});

const isNextTo = (line: CodeLine | undefined, other: CodeLine | undefined) =>
  !!line && !!other && line.kind === 'same' && Math.abs(line.number - other.number) <= 1;

function firstChange(lines: CodeLine[]) {
  const start = lines.findIndex(({ kind }) => kind !== 'same');
  if (start < 0) return [];
  const length = lines.slice(start).findIndex(({ kind }) => kind === 'same');
  const changed = lines.slice(start, length < 0 ? undefined : start + length);
  const shown = changed.slice(0, MOST_CHANGED);
  const [above, below] = [lines[start - 1], lines[start + changed.length]];
  const isWhole = shown.length === changed.length;
  return [
    ...(isNextTo(above, changed[0]) ? [above!] : []),
    ...shown,
    ...(isWhole && isNextTo(below, changed.at(-1)) ? [below!] : []),
  ];
}

export function mainChange(files: GitHubFile[], wanted: string) {
  const readable = files.filter(({ patch }) => patch);
  const file =
    readable.find(({ filename }) => wanted && filename.endsWith(wanted)) ??
    readable.find(({ filename }) => !MADE_BY_TOOLS.test(filename)) ??
    readable[0];
  return { file: file?.filename ?? '', lines: firstChange(linesOf(file?.patch)) };
}

const shownFiles = (files: GitHubFile[]): PullFile[] =>
  files.slice(0, MOST_FILES).map(({ filename, patch }) => {
    const lines = linesOf(patch);
    return {
      path: filename,
      lines: lines.slice(0, MOST_IN_FILE),
      more: Math.max(0, lines.length - MOST_IN_FILE),
    };
  });

export const everyFile = (files: GitHubFile[], fileCount: number) => ({
  files: shownFiles(files),
  left: Math.max(0, fileCount - MOST_FILES),
});
