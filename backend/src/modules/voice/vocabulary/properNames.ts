import { ALWAYS_CAPITAL, isOrdinary } from './ordinaryWords.ts';

const isVersionOrFile = (word: string) => /\d\.\d|\.(com|md|json|js|mjs|ts|io|dev)$/i.test(word);
const hasCapital = (word: string) => /\p{Lu}/u.test(word);
const hasCapitalInside = (word: string) => /^.\S*\p{Lu}/u.test(word);

export const withoutCodeAndLinks = (text: unknown) =>
  String(text || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/https?:\S+/g, ' ')
    .replace(/\S*[/\\_]\S*/g, ' ')
    .replace(/[*#>|]/g, ' ');

function isName(word: string, opensLine: boolean) {
  if (isVersionOrFile(word)) return false;
  if (word.startsWith('@')) return true;
  if (!hasCapital(word) || ALWAYS_CAPITAL.has(word) || isOrdinary(word)) return false;
  return !opensLine || hasCapitalInside(word);
}

function namesInLine(line: string) {
  const names: string[] = [];
  for (const match of line.matchAll(/@?[\p{L}][\p{L}\p{N}'’.-]*[\p{L}\p{N}]/gu)) {
    const word = match[0].replace(/['’]s$/, '');
    const opensLine = !line.slice(0, match.index).trim();
    if (isName(word, opensLine)) names.push(word.replace(/^@/, ''));
  }
  return names;
}

export const properNames = (text: unknown) =>
  withoutCodeAndLinks(text)
    .split(/\n+|(?<=[.!?:])\s+/)
    .flatMap(namesInLine);
