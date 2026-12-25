import type { SkillFile } from './types.ts';

function detailsIn(head: string) {
  const details: Record<string, string> = {};
  for (const line of head.split('\n')) {
    const colon = line.indexOf(':');
    if (colon <= 0) continue;
    details[line.slice(0, colon).trim()] = line
      .slice(colon + 1)
      .trim()
      .replace(/^["']|["']$/g, '');
  }
  return details;
}

export function parse(text: string, folderName: string): SkillFile {
  const parts = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  const details = parts ? detailsIn(parts[1]!) : {};
  return {
    name: details.name || folderName,
    description: details.description || '',
    body: parts ? parts[2]! : text,
  };
}
