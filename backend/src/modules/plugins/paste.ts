import { fromClaudeCommand } from './claudeCommand.ts';
import { guessName, namedServer } from './serverSpec.ts';
import { splitCommand } from './splitCommand.ts';
import type { GivenServer, NamedServer, PastedServers } from './types.ts';

const SETTING = /^[A-Z_][A-Z0-9_]*=/;

function fromJson(text: string): NamedServer[] {
  const pasted: PastedServers = JSON.parse(text);
  return Object.entries(serversIn(pasted)).map(([name, server]) => namedServer(name, server));
}
function serversIn(pasted: PastedServers): Record<string, GivenServer> {
  const several = pasted.mcpServers || pasted.servers;
  if (several) return several;
  if (!pasted.command && !pasted.url) return pasted as Record<string, GivenServer>;
  const guessed = guessName(pasted.command || '', (pasted.args || []) as string[]);
  return { [pasted.name || guessed || 'server']: pasted };
}

function fromLink(link: string) {
  const host = new URL(link).hostname.replace(/^(www|mcp|api)\./, '');
  return namedServer(host.split('.')[0], { url: link });
}

function fromCommand(words: string[]) {
  const env: Record<string, string> = {};
  const rest = [...words];
  while (rest.length && SETTING.test(rest[0]!)) {
    const [key, ...value] = rest.shift()!.split('=') as [string, ...string[]];
    env[key] = value.join('=');
  }
  const [command, ...args] = rest;
  if (command === undefined) throw new Error('Could not read that command');
  return namedServer(guessName(command, args), { command, args, env });
}

export function serversFrom(input: unknown): NamedServer[] {
  const text = String(input || '').trim();
  if (!text) throw new Error('Paste a server link, command or JSON');
  if (text.startsWith('{')) return fromJson(text);
  if (/^https?:\/\//.test(text) && !/\s/.test(text)) return [fromLink(text)];
  const words = splitCommand(text.replace(/\\\n/g, ' '));
  return [fromClaudeCommand(words) ?? fromCommand(words)];
}
