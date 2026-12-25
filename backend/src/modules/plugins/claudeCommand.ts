import { guessName, namedServer } from './serverSpec.ts';
import type { NamedServer } from './types.ts';

interface AddOptions {
  name: string;
  target: string[];
  transport?: string;
  env: Record<string, string>;
  headers: Record<string, string>;
}

const START = ['claude', 'mcp'];
const isLink = (word?: string) => /^https?:\/\//.test(word || '');

function readOption(option: string, rest: string[], options: AddOptions) {
  if (option === '-e' || option === '--env') {
    const [key, ...value] = rest.shift()!.split('=') as [string, ...string[]];
    options.env[key] = value.join('=');
  } else if (option === '-H' || option === '--header') {
    const [key, ...value] = rest.shift()!.split(':') as [string, ...string[]];
    options.headers[key.trim()] = value.join(':').trim();
  } else if (option === '-t' || option === '--transport') options.transport = rest.shift();
  else if (option === '-s' || option === '--scope') rest.shift();
  else if (option.startsWith('--transport=')) options.transport = option.slice('--transport='.length);
  else if (!options.name) options.name = option;
  else options.target.push(option);
}

function readOptions(words: string[]): AddOptions {
  const options: AddOptions = { name: '', target: [], transport: '', env: {}, headers: {} };
  const end = words.indexOf('--');
  const rest = end >= 0 ? words.slice(0, end) : [...words];
  while (rest.length) readOption(rest.shift()!, rest, options);
  if (end >= 0) options.target = words.slice(end + 1);
  return options;
}

function fromAdd(words: string[]): NamedServer {
  const { name, target, transport, env, headers } = readOptions(words);
  const [command, ...args] = target;
  if (isLink(command))
    return namedServer(name, { type: transport === 'sse' ? 'sse' : 'http', url: command, headers });
  if (!target.length) throw new Error('That command has no server to run');
  return namedServer(name || guessName(command!, args), { command, args, env });
}
function fromAddJson(words: string[]): NamedServer {
  const rest = words.filter(word => !/^(-s|--scope)$/.test(word));
  const name = rest.find(word => !word.startsWith('-') && !word.startsWith('{'));
  return namedServer(name, JSON.parse(rest.find(word => word.startsWith('{'))!));
}

export function fromClaudeCommand(words: string[]): NamedServer | null {
  if (START.some((word, place) => words[place] !== word)) return null;
  const [, , action, ...rest] = words;
  if (action === 'add-json') return fromAddJson(rest);
  return action === 'add' ? fromAdd(rest) : null;
}
