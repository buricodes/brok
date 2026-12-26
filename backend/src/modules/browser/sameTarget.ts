const depthOf = (line: string) => line.length - line.trimStart().length;
const wordsOf = (line: string) => line.trim().replace(/ \[(?:ref|cursor|active)[^\]]*\]/g, '');
const nameOf = (line: string) => line.trim().replace(/ \[.*$/, '');

function blockAt(lines: string[], start: number) {
  const depth = depthOf(lines[start]!);
  const next = lines.findIndex((line, place) => place > start && depthOf(line) <= depth);
  return lines.slice(start, next < 0 ? undefined : next);
}

function parentOf(lines: string[], place: number) {
  const depth = depthOf(lines[place]!);
  return lines.findLastIndex((line, above) => above < place && depthOf(line) < depth);
}

function rowAround(lines: string[], place: number, name: string) {
  let row = blockAt(lines, place);
  for (let above = parentOf(lines, place); above >= 0; above = parentOf(lines, above)) {
    const wider = blockAt(lines, above);
    if (wider.filter(line => nameOf(line) === name).length > 1) break;
    row = wider;
  }
  return row.map(wordsOf).join('\n');
}

function find(page: string, ref: string) {
  const lines = page.split('\n');
  const place = lines.findIndex(line => line.includes(`[ref=${ref}]`));
  if (place < 0) return null;
  const name = nameOf(lines[place]!);
  const twins = lines.flatMap((line, at) => (nameOf(line) === name ? [at] : []));
  return {
    name,
    count: twins.length,
    position: twins.indexOf(place),
    row: () => rowAround(lines, place, name),
  };
}

export function isSameTarget(before: string, after: string, ref: string) {
  if (before === after) return true;
  const was = find(before, ref);
  const is = find(after, ref);
  if (!was || !is || was.name !== is.name || was.count !== is.count) return false;
  return was.count === 1 || (was.position === is.position && was.row() === is.row());
}
