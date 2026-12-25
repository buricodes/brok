import { colourCode } from './colourCode.ts';
import { titleOf } from './languageNames.ts';

const MOST_LINES = 4000;
const FILE_LIKE = /[\w-]\.\w{1,8}$/;

function readInfo(info: string) {
  const [first = '', ...rest] = info.trim().split(/\s+/);
  const named = rest
    .join(' ')
    .replace(/^(title|file|filename)=/i, '')
    .replace(/^["'{(]+|["'})]+$/g, '');
  const file = named || (FILE_LIKE.test(first) ? (first.split(':').pop() ?? '') : '');
  const language = /\.(\w+)$/.exec(first)?.[1] ?? first.split(':')[0] ?? '';
  return { file, language: language.toLowerCase() };
}

export function readCode(info: string, source: string) {
  const { file, language } = readInfo(info);
  const text = source.replace(/\n$/, '');
  const lines = colourCode(text, language);
  return {
    file,
    text,
    label: file || titleOf(language),
    isPlain: !file && !language,
    lines: lines.slice(0, MOST_LINES),
    hiddenLines: Math.max(0, lines.length - MOST_LINES),
  };
}
