import { ActionFacts } from '../../approvals/index.ts';
import type { ToolInput } from '../../approvals/types.ts';
import * as Copies from '../copies/index.ts';
import { addLook } from '../looks/keeping.ts';
import { addFolder, folderAt, saveFolders } from '../repository.ts';
import type { KeptFolder } from '../types.ts';
import { projectOf } from '../where.ts';
import { jobOf } from './current.ts';

const BEFORE = 'Before';

const mayChange = (agentId: string, tool: string, input: ToolInput) =>
  ActionFacts.changesFiles(tool) || (tool === 'Bash' && !ActionFacts.obviouslySafe(agentId, tool, input));

const MOST_KEPT = 300;

async function whatToKeep(folder: KeptFolder) {
  const names = (await Copies.leftOutIn(folder)).filter(name => !Copies.isMadeByTools(name));
  return names.length > MOST_KEPT ? null : names;
}

async function keepFirst(folder: KeptFolder, agentId: string, at: number) {
  const tree = await Copies.takeCopy(folder);
  if (!tree) return { before: '' };
  const look = await addLook(folder, tree, BEFORE);
  folder.open ??= { agentId, before: look.id, at };
  saveFolders();
  return { before: look.id, keeps: await whatToKeep(folder) };
}

export async function keepBefore(agentId: string, tool: string, input: ToolInput) {
  if (!mayChange(agentId, tool, input)) return null;
  const place = projectOf(agentId, tool, input);
  if (!place) return null;
  const job = jobOf(agentId);
  const folder = folderAt(place) ?? addFolder(place);
  return Copies.inTurn(folder, async () => {
    const known = job.folders.get(folder.id);
    if (known) return known.before ? folder : null;
    const kept = await keepFirst(folder, agentId, job.at).catch((problem: Error) => {
      console.log(`${folder.name} could not be kept: ${problem.message.slice(0, 200)}`);
      return { before: '' };
    });
    job.folders.set(folder.id, kept);
    return kept.before ? folder : null;
  });
}
