const MOST_NOISY = 200;

const shape = (line: string) => line.replace(/\d+/g, '#').toLowerCase();

const linesOf = (text: string, skipped: Set<string>) =>
  String(text)
    .split('\n')
    .filter(line => line && !skipped.has(shape(line)));

export function differ(from: string, to: string, noisy: string[] = []) {
  const skipped = new Set(noisy);
  const before = linesOf(from, skipped);
  const after = linesOf(to, skipped);
  const had = new Set(before);
  const has = new Set(after);
  return { gone: before.filter(line => !has.has(line)), added: after.filter(line => !had.has(line)) };
}

export function noise(first: string, second: string) {
  const { gone, added } = differ(first, second);
  return [...new Set([...gone, ...added].map(shape))].slice(0, MOST_NOISY);
}
