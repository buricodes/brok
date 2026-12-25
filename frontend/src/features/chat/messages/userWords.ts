import { INTERVIEW, INTERVIEW_WORDS } from '../interview.ts';

const NOTES_FOR_THE_BOT = [
  /^\[voice\] /,
  /\n\n\(Page pg_\w+: [^\n]*\)$/,
  /\n*\(Film notes: [\s\S]*\)$/,
  /\n*\(Picture marks: [\s\S]*\)$/,
];

export const shownWords = (content = '') =>
  content === INTERVIEW
    ? INTERVIEW_WORDS
    : NOTES_FOR_THE_BOT.reduce((words, note) => words.replace(note, ''), content);

export function splitQuotes(words: string) {
  const lines = words.split('\n');
  const firstOwn = lines.findIndex(line => !/^>( |$)/.test(line));
  const quoted = firstOwn < 0 ? lines.length : firstOwn;
  const quotes = lines
    .slice(0, quoted)
    .map(line => line.slice(2))
    .join('\n')
    .split(/\n{2,}/)
    .map(quote => quote.replaceAll('\n', ' ').trim())
    .filter(Boolean);
  if (!quotes.length) return { quotes, rest: words };
  return { quotes, rest: lines.slice(quoted).join('\n').replace(/^\n+/, '') };
}
