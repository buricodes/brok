const WIDE_START = [0xff, 0xfe];
const SEPARATORS = [',', ';', '\t', '|'];
const QUOTE = '"';

export function wordsIn(bytes: Buffer, isCut = false) {
  if (WIDE_START.every((byte, place) => bytes[place] === byte))
    return new TextDecoder('utf-16le').decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes, { stream: isCut });
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

export function separatorOf(text: string) {
  const [firstLine = ''] = text.split(/\r?\n/, 1);
  const outsideQuotes = firstLine.replace(/"[^"]*"/g, '');
  const found = SEPARATORS.map(separator => ({ separator, count: outsideQuotes.split(separator).length }));
  return found.reduce((best, each) => (each.count > best.count ? each : best)).separator;
}

export function* rowsOfCells(text: string, separator: string): Generator<string[]> {
  let row: string[] = [];
  let cell = '';
  let isQuoted = false;
  for (let at = 0; at < text.length; at++) {
    const letter = text.charAt(at);
    if (isQuoted) {
      if (letter !== QUOTE) cell += letter;
      else if (text[at + 1] === QUOTE) cell += text[++at];
      else isQuoted = false;
    } else if (letter === QUOTE && !cell) isQuoted = true;
    else if (letter === separator) {
      row.push(cell);
      cell = '';
    } else if (letter === '\n') {
      yield [...row, cell];
      row = [];
      cell = '';
    } else if (letter !== '\r') cell += letter;
  }
  if (cell || row.length) yield [...row, cell];
}
