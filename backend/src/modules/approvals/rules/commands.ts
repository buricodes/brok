import { onlyReads } from '../readingCommands.ts';
import type { RuleMatch } from '../types.ts';

const HARMLESS = new Set([
  'pwd',
  'ls',
  'echo',
  'printf',
  'cat',
  'head',
  'tail',
  'grep',
  'wc',
  'sort',
  'uniq',
  'date',
  'which',
]);
const DOES_NOTHING = new Set(['cd', 'true', 'sleep', 'test']);
const WITH_SUBCOMMANDS = new Set([
  'git',
  'npm',
  'pnpm',
  'yarn',
  'bun',
  'brew',
  'pip',
  'pip3',
  'uv',
  'cargo',
  'go',
  'gh',
  'docker',
  'terraform',
  'kubectl',
  'aws',
  'gcloud',
  'launchctl',
]);
const RUNS_ANYTHING = new Set([
  'python',
  'python3',
  'node',
  'bash',
  'sh',
  'zsh',
  'osascript',
  'perl',
  'ruby',
  'curl',
  'wget',
  'npx',
  'uvx',
  'xargs',
  'find',
  'env',
  'eval',
  'exec',
  'ssh',
  'scp',
  'sed',
  'awk',
  'tee',
  'deno',
]);
const RISKY = new Set([
  'rm',
  'rmdir',
  'unlink',
  'shred',
  'trash',
  'sudo',
  'dd',
  'diskutil',
  'launchctl',
  'crontab',
  'terraform',
  'kubectl',
  'aws',
  'gcloud',
  'docker',
  'kill',
  'pkill',
  'killall',
  'chmod',
  'chown',
  'defaults',
  'git reset',
  'git clean',
  'git config',
  'git filter-branch',
  'git submodule',
  'git bisect',
  'git restore',
  'gh api',
  'gh auth',
  'gh secret',
  'npm exec',
  'npm publish',
  'brew services',
]);
const DELETING = ['rm', 'rmdir', 'unlink'];
const SCRIPT_RUNNERS = ['npm', 'pnpm', 'yarn', 'bun'];
const HARD_PUSH =
  /^(-\w*f\w*|--force.*|-d|--delete|--mirror|--all|--tags|\+.*|:.*|--receive-pack.*|--exec.*|--repo.*)$/;
const MAIN_BRANCH = /(^|[:/])(main|master)$/;
const DELETES = /(^|[\s;&|(`/'"])(rm|rmdir|unlink|shred|trash)(\s|$)|\s-delete\b/;

const isFlag = (word: string) => word.startsWith('-');
const firstTwo = (words: string[]) => words.slice(0, 2).join(' ');

export const isHarmless = (step: string[]) =>
  DOES_NOTHING.has(step[0]!) || (HARMLESS.has(step[0]!) && onlyReads(step));
export const isRisky = (command: string[]) => RISKY.has(command[0]!) || RISKY.has(firstTwo(command));
export const isUnclear = ([program]: string[]) =>
  RUNS_ANYTHING.has(program!) || (program!.includes('/') && !/^[\w./~-]+$/.test(program!));

function withoutFolder(words: string[]) {
  if (words[0] !== 'git') return words;
  let place = 1;
  while (words[place] === '-C') place += 2;
  return ['git', ...words.slice(place)];
}

export function commandOf(step: string[]) {
  const words = withoutFolder(step);
  const [program, action, detail] = words as [string, string?, string?];
  if (!WITH_SUBCOMMANDS.has(program) || !action || isFlag(action)) return [program];
  const hasDetail = program === 'gh' || (SCRIPT_RUNNERS.includes(program) && action === 'run');
  return words.slice(0, hasDetail && detail && !isFlag(detail) ? 3 : 2);
}

function isPlainPush(given: string[], notMain?: boolean) {
  if (given.some(word => HARD_PUSH.test(word))) return false;
  if (!notMain) return true;
  const namesBranch = given.filter(word => !isFlag(word)).length > 1;
  return namesBranch && !given.some(word => MAIN_BRANCH.test(word));
}
const isTooWide = ([program]: string[], words: string[]) =>
  RISKY.has(firstTwo(words)) || (WITH_SUBCOMMANDS.has(program!) && isFlag(words[1] || ''));

export function allows({ cmds, notMain }: RuleMatch, step: string[]) {
  const words = withoutFolder(step);
  if (words[0] === 'git' && words[1] === 'push' && !isPlainPush(words.slice(2), notMain)) return false;
  return cmds!.some(
    command =>
      command.every((word, place) => words[place] === word) &&
      !(command.length === 1 && isTooWide(command, words)),
  );
}

export const quoted = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const mentionsRisky = (written: string) =>
  [...RISKY].some(risky => !DELETING.includes(risky) && mentions(risky.split(' '), written));

export function mentions(command: string[], written: string) {
  if (DELETING.includes(command[0]!)) return DELETES.test(written);
  const words = command.map(quoted).join('(?:\\s+-\\S+(?:\\s+(?!-)[^\\s-]\\S*)?)*?\\s+');
  return new RegExp(`(^|[\\s;&|(\`/'"])${words}(?=[\\s;&|)'"\`]|$)`).test(written);
}
