const QUOTES = ['"', "'"];

export function splitCommand(line: string) {
  const words: string[] = [];
  let word = '';
  let quote = '';
  let hasWord = false;
  const endWord = () => {
    if (word || hasWord) words.push(word);
    word = '';
    hasWord = false;
  };
  for (let place = 0; place < line.length; place++) {
    const letter = line[place]!;
    const isEscape = letter === '\\' && place + 1 < line.length;
    if (quote && letter === quote) quote = '';
    else if (isEscape && quote !== "'") {
      word += line[++place];
      hasWord = true;
    } else if (quote) word += letter;
    else if (QUOTES.includes(letter)) {
      quote = letter;
      hasWord = true;
    } else if (/\s/.test(letter)) endWord();
    else word += letter;
  }
  endWord();
  return words;
}
