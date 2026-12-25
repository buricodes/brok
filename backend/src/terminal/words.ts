const SWITCHES = ['--json', '--no-wait', '--yes', '--help'];

export interface Options {
  json?: boolean;
  yes?: boolean;
  help?: boolean;
  noWait?: boolean;
  timeout?: string;
  from?: string;
  limit?: string;
  q?: string;
  bots?: string;
}

const optionName = (word: string) => (word === '--no-wait' ? 'noWait' : word.slice(2));

export function readWords(typed: string[]) {
  const options: Record<string, string | boolean | undefined> = {};
  const words: string[] = [];
  for (let i = 0; i < typed.length; i++) {
    const word = typed[i]!;
    if (SWITCHES.includes(word)) options[optionName(word)] = true;
    else if (word.startsWith('--')) options[optionName(word)] = typed[++i];
    else words.push(word);
  }
  return { words, options: options as Options };
}
