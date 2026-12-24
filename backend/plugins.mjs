import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db, save, now } from './store.mjs';
import * as Config from './config.mjs';
import * as Platform from './platform.mjs';

const HOME = os.homedir();
const RESERVED = new Set(['brok', 'browser']);
const servers = () => Config.get().mcpServers || {};
const write = s => Config.set({ mcpServers: s });

export function toolPath() {
  const nvm = path.join(HOME, '.nvm/versions/node');
  let nvmBin = [];
  try {
    nvmBin = fs
      .readdirSync(nvm)
      .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))
      .slice(0, 1)
      .map(v => path.join(nvm, v, 'bin'));
  } catch {}
  return [
    ...nvmBin,
    '/opt/homebrew/bin',
    '/usr/local/bin',
    path.join(HOME, '.local/bin'),
    path.join(HOME, '.cargo/bin'),
    process.env.PATH || '/usr/bin:/bin:/usr/sbin:/sbin',
  ].join(':');
}

function split(line) {
  const out = [];
  let cur = '';
  let q = null;
  let any = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === q) q = null;
      else if (c === '\\' && q === '"' && i + 1 < line.length) cur += line[++i];
      else cur += c;
      continue;
    }
    if (c === '"' || c === "'") {
      q = c;
      any = true;
      continue;
    }
    if (c === '\\' && i + 1 < line.length) {
      cur += line[++i];
      any = true;
      continue;
    }
    if (/\s/.test(c)) {
      if (cur || any) out.push(cur);
      cur = '';
      any = false;
      continue;
    }
    cur += c;
  }
  if (cur || any) out.push(cur);
  return out;
}
const slug = s =>
  String(s || 'server')
    .toLowerCase()
    .replace(/^@[^/]+\//, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/^(mcp-server-|server-)/, '')
    .replace(/(-mcp|-mcp-server|-server)$/, '')
    .slice(0, 32) || 'server';

function fromSpec(name, s) {
  if (!s || typeof s !== 'object') throw new Error('Could not read that server');
  if (s.url || s.type === 'http' || s.type === 'sse') {
    if (!/^https?:\/\//.test(s.url || ''))
      throw new Error('The server link must start with http:// or https://');
    return {
      name: slug(name),
      spec: {
        type: s.type === 'sse' ? 'sse' : 'http',
        url: s.url,
        ...(s.headers && Object.keys(s.headers).length ? { headers: s.headers } : {}),
      },
    };
  }
  if (!s.command) throw new Error('A server needs a command or a link');
  return {
    name: slug(name),
    spec: {
      command: s.command,
      args: (s.args || []).map(String),
      ...(s.env && Object.keys(s.env).length ? { env: s.env } : {}),
    },
  };
}
function guessName(cmd, args) {
  if (cmd === 'docker') {
    const img = args.filter(a => !a.startsWith('-')).pop();
    return img?.split('/').pop().split(':')[0];
  }
  const pkg = args.find(a => !a.startsWith('-') && a !== 'run' && a !== 'exec');
  const n = (pkg || cmd).replace(/@[\d.^~]+$|@latest$/, '');
  const m = n.match(/^@([^/]+)\/(.+)$/);
  return m && /^(mcp|server|mcp-server)$/.test(m[2]) ? m[1] : n;
}

export function parse(input) {
  const text = String(input || '').trim();
  if (!text) throw new Error('Paste a server link, command or JSON');
  if (text.startsWith('{')) {
    const j = JSON.parse(text);
    const set =
      j.mcpServers ||
      j.servers ||
      (j.command || j.url ? { [j.name || guessName(j.command || '', j.args || []) || 'server']: j } : j);
    return Object.entries(set).map(([n, s]) => fromSpec(n, s));
  }
  if (/^https?:\/\//.test(text) && !/\s/.test(text))
    return [fromSpec(new URL(text).hostname.replace(/^(www|mcp|api)\./, '').split('.')[0], { url: text })];
  let w = split(text.replace(/\\\n/g, ' '));
  if (w[0] === 'claude' && w[1] === 'mcp' && w[2] === 'add-json') {
    const rest = w.slice(3).filter(a => !/^(-s|--scope)$/.test(a));
    const name = rest.find(a => !a.startsWith('-') && !a.startsWith('{'));
    return [fromSpec(name, JSON.parse(rest.find(a => a.startsWith('{'))))];
  }
  if (w[0] === 'claude' && w[1] === 'mcp' && w[2] === 'add') {
    const env = {};
    const headers = {};
    let transport = '';
    let name = '';
    let target = [];
    const dd = w.indexOf('--');
    const head = dd >= 0 ? w.slice(3, dd) : w.slice(3);
    for (let i = 0; i < head.length; i++) {
      const a = head[i];
      if (a === '-e' || a === '--env') {
        const [k, ...v] = head[++i].split('=');
        env[k] = v.join('=');
      } else if (a === '-H' || a === '--header') {
        const [k, ...v] = head[++i].split(':');
        headers[k.trim()] = v.join(':').trim();
      } else if (a === '-t' || a === '--transport') transport = head[++i];
      else if (a === '-s' || a === '--scope') i++;
      else if (a.startsWith('--transport=')) transport = a.slice(12);
      else if (!name) name = a;
      else target.push(a);
    }
    if (dd >= 0) target = w.slice(dd + 1);
    if (/^https?:\/\//.test(target[0] || ''))
      return [fromSpec(name, { type: transport === 'sse' ? 'sse' : 'http', url: target[0], headers })];
    if (!target.length) throw new Error('That command has no server to run');
    return [
      fromSpec(name || guessName(target[0], target.slice(1)), {
        command: target[0],
        args: target.slice(1),
        env,
      }),
    ];
  }
  const env = {};
  while (w.length && /^[A-Z_][A-Z0-9_]*=/.test(w[0])) {
    const [k, ...v] = w.shift().split('=');
    env[k] = v.join('=');
  }
  if (!w.length) throw new Error('Could not read that command');
  return [fromSpec(guessName(w[0], w.slice(1)), { command: w[0], args: w.slice(1), env })];
}

const PLACEHOLDER = /^(\$\{?[A-Z_][A-Z0-9_]*\}?|<[^>]+>|your[-_ ].*|YOUR_[A-Z_]+|xxx+|\.\.\.)$/i;
export function missing(spec) {
  const vals = [...Object.entries(spec.env || {}), ...Object.entries(spec.headers || {})];
  return vals.filter(([, v]) => !v || PLACEHOLDER.test(String(v).replace(/^Bearer\s+/i, ''))).map(([k]) => k);
}

export function add(input, values = {}) {
  const found = parse(input);
  const s = { ...servers() };
  const added = [];
  for (const { name: n0, spec } of found) {
    let name = RESERVED.has(n0) ? n0 + '-mcp' : n0;
    for (const k of Object.keys(values)) {
      if (spec.env && k in spec.env) spec.env[k] = values[k];
      if (spec.headers && k in spec.headers)
        spec.headers[k] =
          /^Bearer\s/i.test(spec.headers[k]) && !/^Bearer\s/i.test(values[k])
            ? 'Bearer ' + values[k]
            : values[k];
    }
    const need = missing(spec);
    if (need.length) return { needs: need, name };
    s[name] = { ...spec, enabled: true, bots: s[name]?.bots || [], addedAt: now() };
    added.push(name);
  }
  write(s);
  return { added };
}
export function remove(name) {
  const s = { ...servers() };
  delete s[name];
  write(s);
}
export function setServer(name, { enabled, bots }) {
  const s = { ...servers() };
  if (!s[name]) throw new Error('No such server');
  if (enabled !== undefined) s[name].enabled = !!enabled;
  if (bots !== undefined) s[name].bots = (bots || []).filter(id => db.agents[id]);
  write(s);
}
const hide = v => (v ? '•••' + String(v).slice(-3) : '');
export function list() {
  return Object.entries(servers()).map(([name, s]) => ({
    name,
    enabled: s.enabled !== false,
    bots: s.bots || [],
    kind: s.url ? s.type || 'http' : 'command',
    target: s.url ? s.url : [s.command, ...(s.args || [])].join(' '),
    env: Object.fromEntries(Object.entries(s.env || {}).map(([k, v]) => [k, hide(v)])),
    headers: Object.fromEntries(Object.entries(s.headers || {}).map(([k, v]) => [k, hide(v)])),
  }));
}

export function forBot(agentId) {
  const out = {};
  const PATH = toolPath();
  for (const [name, s] of Object.entries(servers())) {
    if (s.enabled === false || (s.bots?.length && !s.bots.includes(agentId))) continue;
    const { enabled, bots, addedAt, ...spec } = s;
    out[name] = spec.command ? { ...spec, env: { PATH, ...(spec.env || {}) } } : spec;
  }
  return out;
}

export const blockedTools = agentId => db.agents[agentId]?.blockedTools || [];
export function setBlocked(agentId, tools) {
  const a = db.agents[agentId];
  if (!a) throw new Error('No such Bot');
  const list = [
    ...new Set(
      (Array.isArray(tools) ? tools : String(tools || '').split(/[\s,]+/)).map(t => t.trim()).filter(Boolean),
    ),
  ];
  a.blockedTools = list.length ? list : undefined;
  save();
  return list;
}
export const BUILTIN_TOOLS = [
  'Bash',
  'Read',
  'Write',
  'Edit',
  'Glob',
  'Grep',
  'WebSearch',
  'WebFetch',
  'Task',
  'NotebookEdit',
];

export function launchers() {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const dir = path.join(Platform.DATA, 'bin');
  fs.mkdirSync(dir, { recursive: true });
  const make = (name, script) => {
    const f = path.join(dir, name);
    const body = `#!/bin/sh\nELECTRON_RUN_AS_NODE=1 exec "${process.execPath}" "${path.join(here, script)}" "$@"\n`;
    if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== body) {
      fs.writeFileSync(f, body);
      fs.chmodSync(f, 0o755);
    }
    return f;
  };
  const cli = make('brok', 'cli.mjs');
  const mcp = make('brok-mcp', 'teammcp.mjs');
  const local = path.join(HOME, '.local/bin/brok');
  try {
    if (
      fs.existsSync(path.dirname(local)) &&
      (!fs.existsSync(local) || fs.lstatSync(local).isSymbolicLink())
    ) {
      fs.rmSync(local, { force: true });
      fs.symlinkSync(cli, local);
    }
  } catch {}
  return { cli, mcp, onPath: fs.existsSync(local) };
}
