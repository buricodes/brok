import YAML from 'yaml';
import type { TeamFile } from '../types.ts';

const WITH_FRONT = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;

export function readTeamFile(text: string): TeamFile {
  const found = text.match(WITH_FRONT);
  if (!found) throw new Error('This is not a team file (no frontmatter)');
  return YAML.parse(found[1]!) || {};
}

export function readSkillFile(text: string) {
  const [, front, body] = String(text).match(WITH_FRONT) || [];
  const meta = (front !== undefined && YAML.parse(front)) || {};
  return { description: meta.description || '', content: (body ?? text).trim() };
}

export const withFrontMatter = (meta: object, body: string) =>
  `---\n${YAML.stringify(meta, { lineWidth: 0 })}---\n\n${body}`;
