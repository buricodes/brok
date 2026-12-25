import { familyOf } from './languageNames.ts';
import { LANGUAGES, NUMBER, VALUES, type Language } from './languages.ts';
import type { CodeLook, CodePart } from './types.ts';

const MOST_COLOURED = 60_000;
const HEX_COLOUR = '(?<=[:\\s,(])#[\\da-fA-F]{3,8}\\b';
const CALLED = /^\s*\(/;
const LOOK_AHEAD = 3;
const readers = new Map<Language, RegExp>();

function readerOf(language: Language) {
  const known = readers.get(language);
  if (known) return known;
  const { comments, first, strings, later } = language;
  const parts = [
    `(?<comment>${comments})`,
    first && `(?<first>${first[1]})`,
    strings.length > 0 && `(?<string>${strings.join('|')})`,
    later && `(?<later>${later[1]})`,
    `(?<number>${NUMBER}|${HEX_COLOUR})`,
    '(?<word>[A-Za-z_$][\\w$]*)',
  ];
  const reader = new RegExp(parts.filter(Boolean).join('|'), 'gm');
  readers.set(language, reader);
  return reader;
}

function lookOfWord(word: string, after: string, { keywords, ignoresCase }: Language) {
  if (keywords.has(ignoresCase ? word.toLowerCase() : word)) return 'keyword';
  if (VALUES.has(word)) return 'number';
  return CALLED.test(after) ? 'function' : '';
}

function lookOf(found: RegExpExecArray, source: string, language: Language): CodeLook | '' {
  const { comment, first, string, later, number, word } = found.groups ?? {};
  if (comment) return 'comment';
  if (first) return language.first?.[0] ?? '';
  if (string) return 'string';
  if (later) return language.later?.[0] ?? '';
  if (number) return 'number';
  if (!word) return '';
  const end = found.index + word.length;
  return lookOfWord(word, source.slice(end, end + LOOK_AHEAD), language);
}

function partsOf(source: string, language: Language) {
  const parts: CodePart[] = [];
  let end = 0;
  for (const found of source.matchAll(readerOf(language))) {
    const look = found[0] && lookOf(found, source, language);
    if (!look) continue;
    if (found.index > end) parts.push(['', source.slice(end, found.index)]);
    parts.push([look, found[0]]);
    end = found.index + found[0].length;
  }
  if (end < source.length) parts.push(['', source.slice(end)]);
  return parts;
}

function lookOfChange(line: string): CodeLook | '' {
  if (/^(\+\+\+|---|@@|diff |index )/.test(line)) return 'comment';
  if (line.startsWith('+')) return 'added';
  return line.startsWith('-') ? 'removed' : '';
}

export function colourCode(source: string, language: string): CodePart[][] {
  const plain = source.split('\n');
  if (/^(diff|patch)$/.test(language)) return plain.map(line => [[lookOfChange(line), line]]);
  const family = familyOf(language);
  if (!family || source.length > MOST_COLOURED) return plain.map(line => [['', line]]);
  const lines: CodePart[][] = [[]];
  for (const [look, text] of partsOf(source, LANGUAGES[family]))
    text.split('\n').forEach((words, place) => {
      if (place) lines.push([]);
      if (words) lines.at(-1)?.push([look, words]);
    });
  return lines;
}
