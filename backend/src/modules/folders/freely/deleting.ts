import fs from 'node:fs';
import path from 'node:path';
import { ActionFacts } from '../../approvals/index.ts';
import * as Copies from '../copies/index.ts';
import type { KeptFolder } from '../types.ts';

const DELETES = ['rm', 'rmdir', 'unlink'];
const OTHER_WAYS = /\brimraf\b|\bdel-cli\b|\bgit\s+(-\S+\s+)*(clean|rm|stash|checkout|switch|branch)\b/;

const deletes = ([program = '']: string[]) => DELETES.includes(program);
export const mentionsDeleting = (command: string) =>
  ActionFacts.mentions(['rm'], command) || OTHER_WAYS.test(command);

const sameName = (one: string, other: string) =>
  one.normalize('NFC').toLowerCase() === other.normalize('NFC').toLowerCase();

function nameOnDisk(place: string) {
  const parent = fs.realpathSync.native(path.dirname(place));
  const name = path.basename(place);
  const names = fs.readdirSync(parent);
  return path.join(parent, names.includes(name) ? name : (names.find(each => sameName(each, name)) ?? name));
}

async function isOwnWork(folder: KeptFolder, before: string, start: string, target: string) {
  if (/[*?[\]~{}]/.test(target)) return false;
  const given = path.resolve(start, target);
  if (!fs.existsSync(path.dirname(given))) return true;
  const name = path.relative(folder.path, nameOnDisk(given));
  if (!name || name.startsWith('..') || path.isAbsolute(name)) return false;
  if (name.split(path.sep)[0] === '.git') return false;
  if ((await Copies.leftOutIn(folder, name)).some(left => !Copies.isMadeByTools(left))) return false;
  const made = new Set(folder.made);
  return (await Copies.filesIn(folder, before, name)).every(file => made.has(file));
}

export async function deletesOnlyOwnWork(folder: KeptFolder, before: string, start: string, command: string) {
  const steps = ActionFacts.parts(command);
  if (!steps?.every(step => step[0] !== 'cd' && (deletes(step) || ActionFacts.isHarmless(step))))
    return false;
  const targets = steps.filter(deletes).flatMap(step => step.slice(1).filter(word => !word.startsWith('-')));
  if (!targets.length) return false;
  for (const target of targets) if (!(await isOwnWork(folder, before, start, target))) return false;
  return true;
}
