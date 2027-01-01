const LONGEST_LINE = 120;

const countOf = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].length;
const named = (count: number, one: string, more = `${one}s`) =>
  count ? `${count} ${count === 1 ? one : more}` : '';

export function describeText(text: string) {
  const lines = text.split('\n').filter(line => line.trim());
  const facts = [
    named(text.split('\n').length, 'line'),
    named(countOf(text, /\S+/g), 'word'),
    named(countOf(text, /^#{1,6} /gm), 'heading'),
    named(countOf(text, /^\|( --- \|)+$/gm), 'table'),
    named(countOf(text, /(?<!!)\[[^[\]]{1,2000}\]\([^()\s]{1,4000}\)/g), 'link'),
  ].filter(Boolean);
  return `${facts.join(', ')}. First line: “${(lines[0] || '').slice(0, LONGEST_LINE)}”. Last line: “${(lines.at(-1) || '').slice(0, LONGEST_LINE)}”.`;
}
