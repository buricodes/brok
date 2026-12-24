// Skills = real Claude Code skills: <bot folder>/.claude/skills/<slug>/SKILL.md, loaded by Claude Code
// automatically (project setting source). Bots save them with the brok save_skill tool; the UI lists/edits them.
import fs from 'node:fs';

import path from 'node:path';
import * as Transcript from './transcript.mjs';
import * as Platform from './platform.mjs';

export const WORK = process.env.BROK_WORKDIR || path.join(Platform.DATA, 'bots');
const dir = agentId => path.join(WORK, agentId, '.claude/skills');
export const slug = s =>
  String(s)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60) || 'skill';

function parse(file) {
  const raw = fs.readFileSync(file, 'utf8');
  const m = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  const meta = {};
  if (m)
    for (const l of m[1].split('\n')) {
      const i = l.indexOf(':');
      if (i > 0)
        meta[l.slice(0, i).trim()] = l
          .slice(i + 1)
          .trim()
          .replace(/^["']|["']$/g, '');
    }
  return {
    name: meta.name || path.basename(path.dirname(file)),
    description: meta.description || '',
    body: m ? m[2] : raw,
  };
}
export function list(agentId) {
  const d = dir(agentId);
  if (!fs.existsSync(d)) return [];
  return fs
    .readdirSync(d)
    .filter(n => fs.existsSync(path.join(d, n, 'SKILL.md')))
    .map(n => ({
      id: n,
      ...parse(path.join(d, n, 'SKILL.md')),
      mtime: fs.statSync(path.join(d, n, 'SKILL.md')).mtimeMs,
    }));
}
export function save(agentId, { name, description, content }) {
  const s = slug(name);
  const d = path.join(dir(agentId), s);
  fs.mkdirSync(d, { recursive: true });
  const file = path.join(d, 'SKILL.md');
  if (fs.existsSync(file)) {
    const hist = path.join(d, '.history');
    fs.mkdirSync(hist, { recursive: true });
    fs.copyFileSync(file, path.join(hist, Date.now() + '.md'));
  }
  const desc = String(description || '').replace(/\n/g, ' ');
  fs.writeFileSync(file, `---\nname: ${s}\ndescription: ${desc}\n---\n\n${content}\n`);
  Transcript.emitStateChanged(agentId, ['skills', 'botSkills']);
  return { name: s, description: desc, content, sourcePath: file };
}
export function remove(agentId, name) {
  fs.rmSync(path.join(dir(agentId), slug(name)), { recursive: true, force: true });
  Transcript.emitStateChanged(agentId, ['skills', 'botSkills']);
}

const histDir = (agentId, id) => path.join(dir(agentId), slug(id), '.history');
export function fileOf(agentId, id) {
  return path.join(dir(agentId), slug(id), 'SKILL.md');
}
export function versions(agentId, id) {
  const h = histDir(agentId, id);
  if (!fs.existsSync(h)) return [];
  return fs
    .readdirSync(h)
    .filter(n => /^\d+\.md$/.test(n))
    .map(n => Number(n.slice(0, -3)))
    .sort((a, b) => b - a);
}
const textOf = (agentId, id, at) =>
  parse(at ? path.join(histDir(agentId, id), at + '.md') : fileOf(agentId, id))
    .body.replace(/\r/g, '')
    .trim();
export function story(agentId, id) {
  const file = fileOf(agentId, id);
  if (!fs.existsSync(file)) throw new Error('That skill is not there any more.');
  const past = versions(agentId, id).slice(0, 40).reverse();
  const s = parse(file);
  const list = past.map((at, i) => ({
    key: at,
    at: i ? past[i - 1] : fs.statSync(path.dirname(file)).birthtimeMs || 0,
    body: textOf(agentId, id, at),
  }));
  list.push({
    key: 0,
    at: past.length ? Math.max(past.at(-1), fs.statSync(file).mtimeMs) : fs.statSync(file).mtimeMs,
    body: textOf(agentId, id, 0),
  });
  const kept = list.filter((v, i) => v.key === 0 || v.body !== list[i + 1].body);
  return {
    id: slug(id),
    name: s.name,
    description: s.description,
    cut: versions(agentId, id).length > 40,
    versions: kept.map(v => ({ key: v.key, at: v.at, body: v.body.slice(0, 200_000) })),
  };
}
export function useVersion(agentId, id, key, undo) {
  const file = fileOf(agentId, id);
  const h = histDir(agentId, id);
  const old = path.join(h, Number(key) + '.md');
  if (!fs.existsSync(file) || !versions(agentId, id).includes(Number(key)))
    throw new Error('That version is not kept any more.');
  const text = fs.readFileSync(old);
  const at = Math.max(Date.now(), (versions(agentId, id)[0] || 0) + 1);
  if (!undo) fs.copyFileSync(file, path.join(h, at + '.md'));
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
  if (undo) fs.rmSync(old);
  Transcript.emitStateChanged(agentId, ['skills', 'botSkills']);
  return { undo: at };
}
export function rollback(agentId, id) {
  const [at] = versions(agentId, id);
  if (!at) throw new Error('There is no earlier version of this skill.');
  useVersion(agentId, id, at);
  return { restored: at };
}
export const OPS = {
  'skill-story': x => story(String(x.agentId || ''), String(x.id || '')),
  'skill-open': x => {
    const f = fileOf(String(x.agentId || ''), String(x.id || ''));
    if (!fs.existsSync(f)) throw new Error('That skill is not there any more.');
    Platform.open(f);
  },
  'skill-remove': x => {
    remove(String(x.agentId || ''), String(x.id || ''));
    return { ok: true };
  },
  'skill-use': x => useVersion(String(x.agentId || ''), String(x.id || ''), x.key, !!x.undo),
};
export function overview(agentId) {
  return list(agentId).map(s => ({
    id: s.id,
    name: s.name,
    description: s.description,
    mtime: s.mtime,
    path: fileOf(agentId, s.id),
    earlier: versions(agentId, s.id)[0] || 0,
  }));
}
