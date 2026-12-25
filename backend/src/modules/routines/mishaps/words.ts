const LONGEST_ERROR = 200;

export function shortLine(given: unknown, most: number) {
  const line = String(given || '')
    .replace(/\s+/g, ' ')
    .trim();
  return line.length > most ? `${line.slice(0, most - 1).trimEnd()}…` : line;
}

export function plainError(said?: string) {
  const error = String(said || '').replace(/^(The Bot hit an error|Claude Code exited):\s*/i, '');
  const line = shortLine(error, LONGEST_ERROR);
  if (/overloaded|529|503|temporar/i.test(line)) return 'The AI service was too busy.';
  if (/network|ENOTFOUND|ECONN|fetch failed|timed? ?out|offline/i.test(line))
    return 'Brok could not reach the internet.';
  return line;
}
