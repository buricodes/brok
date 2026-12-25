import * as Transcript from '../../lib/transcript.ts';
import { withoutCommands } from '../../lib/withoutCommands.ts';
import { slug } from './naming.ts';
import { fileOf, readAll, removeSkill, versions, writeSkill } from './repository.ts';
import type { NewSkill, SavedSkill, Skill } from './types.ts';

export const tellWindow = (agentId: string) => Transcript.emitStateChanged(agentId, ['skills', 'botSkills']);

export const list = (agentId: string): Skill[] => readAll(agentId);

export const overview = (agentId: string) =>
  list(agentId).map(({ id, name, description, mtime }) => ({
    id,
    name,
    description,
    mtime,
    path: fileOf(agentId, id),
    earlier: versions(agentId, id)[0] || 0,
  }));

export function save(agentId: string, { name, description, content: given }: NewSkill): SavedSkill {
  const content = given && withoutCommands(given);
  const id = slug(name);
  const about = withoutCommands(description || '').replace(/[\r\n]+/g, ' ');
  const sourcePath = writeSkill(agentId, id, `---\nname: ${id}\ndescription: ${about}\n---\n\n${content}\n`);
  tellWindow(agentId);
  return { name: id, description: about, content, sourcePath };
}

export function remove(agentId: string, name: unknown) {
  removeSkill(agentId, name);
  tellWindow(agentId);
}
