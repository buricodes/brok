import { now } from '../../lib/store.ts';
import { serversFrom } from './paste.ts';
import { isBot, readServers, writeServers } from './repository.ts';
import { missingKeys } from './serverSpec.ts';
import { toolPath } from './toolPath.ts';
import type { ServerChange, ServerSpec, StoredServer } from './types.ts';

const RESERVED = new Set(['brok', 'browser']);
const SHOWN_LETTERS = 3;
type Values = Record<string, string>;

const isBearer = (value: string) => /^Bearer\s/i.test(value);

function fillIn(spec: ServerSpec, values: Values) {
  for (const [key, value] of Object.entries(values)) {
    if (spec.env && key in spec.env) spec.env[key] = value;
    if (!spec.headers || !(key in spec.headers)) continue;
    const needsBearer = isBearer(spec.headers[key]!) && !isBearer(value);
    spec.headers[key] = needsBearer ? `Bearer ${value}` : value;
  }
}

export function add(input: unknown, values: Values = {}) {
  const found = serversFrom(input);
  const servers = { ...readServers() };
  const added: string[] = [];
  for (const { name: wanted, spec } of found) {
    const name = RESERVED.has(wanted) ? `${wanted}-mcp` : wanted;
    fillIn(spec, values);
    const needs = missingKeys(spec);
    if (needs.length) return { needs, name };
    servers[name] = { ...spec, enabled: true, bots: servers[name]?.bots || [], addedAt: now() };
    added.push(name);
  }
  writeServers(servers);
  return { added };
}

const starts = ({ url, command, args }: ServerSpec) =>
  url ? `connect to ${url}` : `run on this Mac: ${[command, ...(args || [])].join(' ')}`;
export const describe = (input: unknown) =>
  serversFrom(input).map(({ name, spec }) => ({ name, does: starts(spec) }));

export function remove(name: string) {
  const servers = { ...readServers() };
  delete servers[name];
  writeServers(servers);
}

export function setServer(name: string, { enabled, bots }: ServerChange) {
  const servers = { ...readServers() };
  const server = servers[name];
  if (!server) throw new Error('No such server');
  if (enabled !== undefined) server.enabled = !!enabled;
  if (bots !== undefined) server.bots = (bots || []).filter(isBot);
  writeServers(servers);
}

const hide = (value: unknown) => (value ? '•••' + String(value).slice(-SHOWN_LETTERS) : '');
const hideAll = (values: Values = {}) =>
  Object.fromEntries(Object.entries(values).map(([key, value]) => [key, hide(value)]));

const shown = (name: string, server: StoredServer) => ({
  name,
  enabled: server.enabled !== false,
  bots: server.bots || [],
  kind: server.url ? server.type || 'http' : 'command',
  target: server.url ? server.url : [server.command, ...(server.args || [])].join(' '),
  env: hideAll(server.env),
  headers: hideAll(server.headers),
});
export const list = () => Object.entries(readServers()).map(([name, server]) => shown(name, server));

const isFor = ({ enabled, bots }: StoredServer, agentId: string) =>
  enabled !== false && (!bots?.length || bots.includes(agentId));

export function forBot(agentId: string) {
  const servers: Record<string, ServerSpec> = {};
  const PATH = toolPath();
  for (const [name, server] of Object.entries(readServers())) {
    if (!isFor(server, agentId)) continue;
    const { enabled, bots, addedAt, ...spec } = server;
    servers[name] = spec.command ? { ...spec, env: { PATH, ...(spec.env || {}) } } : spec;
  }
  return servers;
}
