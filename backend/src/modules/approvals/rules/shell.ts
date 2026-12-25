interface Reading {
  readonly text: string;
  place: number;
  steps: string[][];
  word: string | null;
}

const QUOTES = `'"`;
const BEYOND_US = '`$<>(){}#';
const BETWEEN_STEPS = ';&|\n';
const HARMLESS_ENDINGS = [/\s*2>&1/g, /\s*(?:2|&)?>\s*\/dev\/null(?![^\s;&|])/g];

function nextLetter(reading: Reading) {
  const letter = reading.text[reading.place] ?? '';
  reading.place += 1;
  return letter;
}
const hasMore = ({ place, text }: Reading) => place < text.length;
const addToWord = (reading: Reading, letters: string) => {
  reading.word = (reading.word ?? '') + letters;
};
function endWord(reading: Reading) {
  if (reading.word !== null) reading.steps.at(-1)!.push(reading.word);
  reading.word = null;
}
function endStep(reading: Reading) {
  endWord(reading);
  if (reading.steps.at(-1)!.length) reading.steps.push([]);
}

function readQuoted(reading: Reading, quote: string) {
  const isDouble = quote === '"';
  addToWord(reading, '');
  while (hasMore(reading)) {
    const letter = nextLetter(reading);
    if (letter === quote) return true;
    if (isDouble && (letter === '`' || letter === '$')) return false;
    addToWord(reading, isDouble && letter === '\\' ? nextLetter(reading) : letter);
  }
  return false;
}
function readEscaped(reading: Reading) {
  const letter = nextLetter(reading);
  if (letter !== '\n') addToWord(reading, letter);
}
function readLetter(reading: Reading) {
  const letter = nextLetter(reading);
  if (QUOTES.includes(letter)) return readQuoted(reading, letter);
  if (BEYOND_US.includes(letter)) return false;
  if (letter === '\\') readEscaped(reading);
  else if (BETWEEN_STEPS.includes(letter)) endStep(reading);
  else if (/\s/.test(letter)) endWord(reading);
  else addToWord(reading, letter);
  return true;
}

export function parts(command: unknown): string[][] | null {
  const text = HARMLESS_ENDINGS.reduce((left, ending) => left.replace(ending, ''), String(command || ''));
  const reading: Reading = { text: text.trim(), place: 0, steps: [[]], word: null };
  while (hasMore(reading)) if (!readLetter(reading)) return null;
  endWord(reading);
  const steps = reading.steps.filter(step => step.length);
  const setsVariable = steps.some(step => /^\w+=/.test(step[0]!));
  return steps.length && !setsVariable ? steps : null;
}
