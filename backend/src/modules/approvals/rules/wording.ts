import { nameOf } from './repository.ts';
import type { Rule } from '../types.ts';

const HOW = { free: ' without asking you', ask: ' only after asking you', never: '' };
const TOLD_AT_MOST = 60;
const COMMAND_IN_WORDS: Record<string, string> = {
  'git push': 'push code',
  'git commit': 'commit code',
  'git add': 'get code ready to commit',
  open: 'open files and apps',
  mkdir: 'make folders',
  touch: 'make files',
  cp: 'copy files',
  mv: 'move files',
  pebl: 'start coding sessions',
  'gh pr create': 'open pull requests',
  rm: 'delete files',
  rmdir: 'delete folders',
  unlink: 'delete files',
  trash: 'move files to the Trash',
  kill: 'stop programs',
  pkill: 'stop programs',
  killall: 'stop programs',
  sudo: 'run commands as administrator',
};

export const upperFirst = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
export const spaced = (name: string) => name.replace(/[_-]+/g, ' ');
export const toolInWords = (tool: string) => tool.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();

export function shorten(given: unknown, length: number) {
  const text = String(given || '')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > length ? text.slice(0, length - 1).trimEnd() + '…' : text;
}

export function commandInWords(words: string[]) {
  const known = COMMAND_IN_WORDS[words.join(' ')];
  if (known) return known;
  if (/^(install|add|i|ci)$/.test(words[1] || '')) return `install packages with ${words[0]}`;
  return `run ${words.join(' ')}`;
}

export function inOneLine({ bots, level, does }: Pick<Rule, 'bots' | 'level' | 'does'>) {
  const who = bots.length ? bots.map(nameOf).join(' and ') : 'Every Bot';
  return `${who} may ${level === 'never' ? 'never ' : ''}${does}${HOW[level]}`;
}
const wordsOf = (rule: Rule) => rule.words || inOneLine(rule);
export const sentence = (rule: Rule) => `“${wordsOf(rule)}”`;

export function noteAbout(rules: Rule[]) {
  if (!rules.length) return '';
  const lines = rules.slice(0, TOLD_AT_MOST).map(rule => '- ' + wordsOf(rule));
  return `Rules the user made for you. Follow them everywhere, also where nothing stops you, and never look for a way round one:\n${lines.join('\n')}\nWhen two disagree, the stricter one wins.`;
}
