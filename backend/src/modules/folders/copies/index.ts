import fs from 'node:fs';
import path from 'node:path';
import type { KeptFolder } from '../types.ts';
import { copyOf, git, gitIsHere, prepareCopy } from './git.ts';

const MOST_FILES = 20_000;
const LARGEST = 300e6;
const REFS = 'refs/looks/';
const BY_TOOLS =
  /^(node_modules|dist|build|out|output|coverage|target|tmp|logs?|venv|test-results|playwright-report|__pycache__|\.(venv|vite|next|nuxt|output|turbo|svelte-kit|DS_Store|[\w-]*cache))$|\.(tsbuildinfo|log|pyc)$|^\.[\w-]*cache$/;

const working = new Map<string, Promise<unknown>>();

export function inTurn<Answer>(folder: KeptFolder, work: () => Promise<Answer>): Promise<Answer> {
  const next = (working.get(folder.id) ?? Promise.resolve()).catch(() => {}).then(work);
  working.set(folder.id, next);
  return next;
}

export const isMadeByTools = (name: string) =>
  name
    .split('/')
    .filter(Boolean)
    .some(part => BY_TOOLS.test(part));
const listed = (text: string) => text.split('\0').filter(Boolean);

async function fits(folder: KeptFolder, names: string[]) {
  if (names.length > MOST_FILES) return false;
  let size = 0;
  for (const name of names)
    size += fs.lstatSync(path.join(folder.path, name), { throwIfNoEntry: false })?.size ?? 0;
  return size <= LARGEST;
}

const treeNow = async (folder: KeptFolder) => (await git(folder, ['write-tree'])).trim();

export async function takeCopy(folder: KeptFolder): Promise<string> {
  if (!(await gitIsHere())) return '';
  await prepareCopy(folder);
  if (!fs.existsSync(folder.path)) {
    await git(folder, ['read-tree', '--empty']);
    return treeNow(folder);
  }
  const names = listed(await git(folder, ['ls-files', '-z', '-co', '--exclude-standard']));
  const ownRepos = names.filter(name => name.endsWith('/'));
  if (await fits(folder, names))
    await git(folder, ['add', '-A', '--', '.', ...ownRepos.map(name => `:(exclude,literal)${name}`)]);
  else if (folder.looks.length) await git(folder, ['add', '-u']);
  else return '';
  return treeNow(folder);
}

export async function addTo(folder: KeptFolder, names: string[]) {
  await git(folder, ['add', '-f', '--', ...names.map(name => `:(literal)${name}`)]);
  return treeNow(folder);
}

export async function hold(folder: KeptFolder, lookId: string, tree: string) {
  const commit = (await git(folder, ['commit-tree', tree, '-m', lookId])).trim();
  await git(folder, ['update-ref', REFS + lookId, commit]);
}
export async function letGo(folder: KeptFolder, lookIds: string[]) {
  for (const id of lookIds) await git(folder, ['update-ref', '-d', REFS + id]);
  await git(folder, ['gc', '--prune=now', '--quiet']);
}

export const isKept = (folder: KeptFolder, tree: string) =>
  git(folder, ['cat-file', '-e', tree]).then(
    () => true,
    () => false,
  );
async function changedNames(folder: KeptFolder, from: string, to: string, kind: 'A' | 'D') {
  const found = await git(folder, [
    'diff-tree',
    '-r',
    '-z',
    '--no-renames',
    '--name-only',
    `--diff-filter=${kind}`,
    from,
    to,
  ]);
  return listed(found);
}
export const newNames = (folder: KeptFolder, from: string, to: string) => changedNames(folder, from, to, 'A');

export async function wouldBeCovered(folder: KeptFolder, from: string, to: string) {
  const names = await newNames(folder, from, to);
  return names.filter(name =>
    fs.lstatSync(path.join(folder.path, name), { throwIfNoEntry: false })?.isFile(),
  );
}

const EXCLUDE = 'info/exclude';
const asPattern = (name: string) => '/' + name.replace(/[\\*?[\] !#]/g, '\\$&');

export async function leftOutIn(folder: KeptFolder, name = '.') {
  const place = name === '.' ? name : `:(literal)${name}`;
  return listed(
    await git(folder, ['ls-files', '-z', '-o', '-i', '--exclude-standard', '--directory', '--', place]),
  );
}
async function keepLeavingOut(folder: KeptFolder) {
  const file = path.join(copyOf(folder), EXCLUDE);
  const known = new Set(fs.readFileSync(file, 'utf8').split('\n'));
  const more = (await leftOutIn(folder)).filter(name => !name.includes('\n')).map(asPattern);
  const fresh = more.filter(pattern => !known.has(pattern));
  if (fresh.length) fs.appendFileSync(file, fresh.join('\n') + '\n');
}

export async function putBack(folder: KeptFolder, from: string, tree: string) {
  fs.mkdirSync(folder.path, { recursive: true });
  await keepLeavingOut(folder);
  await git(folder, ['read-tree', '--reset', '-u', tree]);
  const gone = await changedNames(folder, from, tree, 'D');
  const ignored: string[] = [];
  for (const name of gone) if (await isLeftOut(folder, name)) ignored.push(name);
  if (ignored.length)
    await git(folder, [
      'restore',
      `--source=${from}`,
      '--worktree',
      '--',
      ...ignored.map(name => `:(literal)${name}`),
    ]);
}

export async function countChanges(folder: KeptFolder, from: string, to: string) {
  if (!from || from === to) return 0;
  return listed(await git(folder, ['diff-tree', '-r', '-z', '--name-only', from, to])).length;
}
export const filesIn = async (folder: KeptFolder, tree: string, name: string) =>
  listed(await git(folder, ['ls-tree', '-r', '-z', '--name-only', tree, '--', name]));
export const isLeftOut = (folder: KeptFolder, name: string) =>
  git(folder, ['check-ignore', '-q', '--no-index', '--', name]).then(
    () => true,
    () => false,
  );
export const forgetCopy = (folder: KeptFolder) =>
  fs.promises.rm(copyOf(folder), { recursive: true, force: true });
