import type { GivenServer, NamedServer, ServerSpec } from './types.ts';

const LONGEST_NAME = 32;
const FALLBACK_NAME = 'server';
const PLACEHOLDER = /^(\$\{?[A-Z_][A-Z0-9_]*\}?|<[^>]+>|your[-_ ].*|YOUR_[A-Z_]+|xxx+|\.\.\.)$/i;

const shortName = (name: unknown) =>
  String(name || FALLBACK_NAME)
    .toLowerCase()
    .replace(/^@[^/]+\//, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/^(mcp-server-|server-)/, '')
    .replace(/(-mcp|-mcp-server|-server)$/, '')
    .slice(0, LONGEST_NAME) || FALLBACK_NAME;

const isFilled = (values?: Record<string, string>) => !!values && Object.keys(values).length > 0;

function linkSpec({ type, url, headers }: GivenServer): ServerSpec {
  if (!/^https?:\/\//.test(url || '')) throw new Error('The server link must start with http:// or https://');
  return { type: type === 'sse' ? 'sse' : 'http', url, ...(isFilled(headers) ? { headers } : {}) };
}
function commandSpec({ command, args, env }: GivenServer): ServerSpec {
  if (!command) throw new Error('A server needs a command or a link');
  return { command, args: (args || []).map(String), ...(isFilled(env) ? { env } : {}) };
}

export function namedServer(name: unknown, given: GivenServer | null | undefined): NamedServer {
  if (!given || typeof given !== 'object') throw new Error('Could not read that server');
  const isLink = given.url || given.type === 'http' || given.type === 'sse';
  const spec = isLink ? linkSpec(given) : commandSpec(given);
  return { name: shortName(name), spec };
}

function imageName(args: string[]) {
  const image = args.filter(word => !word.startsWith('-')).pop();
  return image?.split('/').pop()!.split(':')[0];
}
export function guessName(command: string, args: string[]) {
  if (command === 'docker') return imageName(args);
  const found = args.find(word => !word.startsWith('-') && word !== 'run' && word !== 'exec');
  const name = (found || command).replace(/@[\d.^~]+$|@latest$/, '');
  const company = name.match(/^@([^/]+)\/(.+)$/);
  return company && /^(mcp|server|mcp-server)$/.test(company[2]!) ? company[1] : name;
}

export function missingKeys(spec: ServerSpec) {
  const values = [...Object.entries(spec.env || {}), ...Object.entries(spec.headers || {})];
  return values
    .filter(([, value]) => !value || PLACEHOLDER.test(String(value).replace(/^Bearer\s+/i, '')))
    .map(([key]) => key);
}
