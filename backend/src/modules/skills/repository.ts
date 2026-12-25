import fs from 'node:fs';
import path from 'node:path';
import { db } from '../../lib/store.ts';
import * as Platform from '../../lib/platform.ts';
import { slug } from './naming.ts';
import { parse } from './parse.ts';

const SKILL_FILE = 'SKILL.md';
const HISTORY = '.history';
export const WORK = process.env.BROK_WORKDIR || path.join(Platform.DATA, 'bots');

const allSkills = (agentId: string) => path.join(WORK, agentId, '.claude/skills');
const skillFolder = (agentId: string, id: unknown) => path.join(allSkills(agentId), slug(id));
const history = (agentId: string, id: unknown) => path.join(skillFolder(agentId, id), HISTORY);
const versionFile = (agentId: string, id: unknown, version: number) =>
  path.join(history(agentId, id), `${version}.md`);
export const fileOf = (agentId: string, id: unknown) => path.join(skillFolder(agentId, id), SKILL_FILE);

export const isSaved = (agentId: string, id: unknown) => fs.existsSync(fileOf(agentId, id));
export const changedAt = (agentId: string, id: unknown) => fs.statSync(fileOf(agentId, id)).mtimeMs;
export const madeAt = (agentId: string, id: unknown) =>
  fs.statSync(skillFolder(agentId, id)).birthtimeMs || 0;

function readFile(file: string) {
  return parse(fs.readFileSync(file, 'utf8'), path.basename(path.dirname(file)));
}
export const readSkill = (agentId: string, id: unknown) => readFile(fileOf(agentId, id));
export const readVersion = (agentId: string, id: unknown, version: number) =>
  readFile(versionFile(agentId, id, version));

export function readAll(agentId: string) {
  const folder = allSkills(agentId);
  if (!fs.existsSync(folder)) return [];
  return fs
    .readdirSync(folder)
    .map(id => ({ id, file: path.join(folder, id, SKILL_FILE) }))
    .filter(({ file }) => fs.existsSync(file))
    .map(({ id, file }) => ({ id, ...readFile(file), mtime: fs.statSync(file).mtimeMs }));
}

export function versions(agentId: string, id: unknown) {
  const folder = history(agentId, id);
  if (!fs.existsSync(folder)) return [];
  return fs
    .readdirSync(folder)
    .filter(name => /^\d+\.md$/.test(name))
    .map(name => Number(name.slice(0, -'.md'.length)))
    .sort((one, other) => other - one);
}

export function writeSkill(agentId: string, folderName: string, text: string) {
  const folder = path.join(allSkills(agentId), folderName);
  const file = path.join(folder, SKILL_FILE);
  fs.mkdirSync(folder, { recursive: true });
  if (fs.existsSync(file)) {
    const earlier = path.join(folder, HISTORY);
    fs.mkdirSync(earlier, { recursive: true });
    fs.copyFileSync(file, path.join(earlier, `${Date.now()}.md`));
  }
  fs.writeFileSync(file, text);
  return file;
}

export function swapIn(agentId: string, id: unknown, version: number, keepCurrentAs: number | null) {
  const file = fileOf(agentId, id);
  const text = fs.readFileSync(versionFile(agentId, id, version));
  if (keepCurrentAs !== null) fs.copyFileSync(file, versionFile(agentId, id, keepCurrentAs));
  const unfinished = `${file}.tmp`;
  fs.writeFileSync(unfinished, text);
  fs.renameSync(unfinished, file);
  if (keepCurrentAs === null) fs.rmSync(versionFile(agentId, id, version));
}

export const removeSkill = (agentId: string, name: unknown) =>
  fs.rmSync(skillFolder(agentId, name), { recursive: true, force: true });

export const chatOf = (agentId: string) => (db.transcripts[agentId] ?? []).map(({ body }) => body);
