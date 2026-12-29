import fs from 'node:fs';
import YAML from 'yaml';
import type { ToolInput } from './types.ts';

interface Change {
  old_string?: unknown;
  new_string?: unknown;
  replace_all?: unknown;
}

const WITH_FRONT = /^---\r?\n([\s\S]*?)\r?\n---(\r?\n|$)/;
const HARMLESS_FIELDS = new Set(['name', 'description', 'version', 'license']);
const RUNS_SOMETHING = /!\s*`|```\s*!|(^|\\n|")\s*(hooks|allowed-tools)\s*:/i;

const readFile = (file: string) => {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return '';
  }
};

function change(text: string, { old_string, new_string, replace_all }: Change) {
  const before = String(old_string ?? '');
  const after = String(new_string ?? '');
  return replace_all ? text.replaceAll(before, () => after) : text.replace(before, () => after);
}

function textAfter(file: string, input: ToolInput) {
  if (input.content !== undefined) return String(input.content);
  const changes = (Array.isArray(input.edits) ? input.edits : [input]) as Change[];
  return changes.reduce(change, readFile(file));
}

function hasPlainFront(text: string) {
  if (!text.trimStart().startsWith('---')) return true;
  const front = WITH_FRONT.exec(text);
  if (!front) return false;
  try {
    const fields: unknown = YAML.parse(front[1]!);
    return (
      !!fields && typeof fields === 'object' && Object.keys(fields).every(name => HARMLESS_FIELDS.has(name))
    );
  } catch {
    return false;
  }
}

export function leavesPlainSkill(file: string, input: ToolInput) {
  const text = textAfter(file, input);
  return hasPlainFront(text) && !RUNS_SOMETHING.test(JSON.stringify([input, text]));
}
