import { freelySchema, folderSchema, goToSchema } from '../../../shared/folders.ts';
import { useFolders } from '../approvals/index.ts';
import { asked, freeFolders, setFreely } from './freely/offer.ts';
import { freely } from './freely/index.ts';
import { changesOf, closeLeftOver, showChanges } from './jobs/after.ts';
import { keepBefore } from './jobs/before.ts';
import { endJob } from './jobs/current.ts';
import { closeOpenCards } from './looks/card.ts';
import { goTo, looksOf } from './looks/goBack.ts';
import { tidyAll } from './looks/keeping.ts';
import type { JobEnd } from './types.ts';

export { promptNote } from './freely/offer.ts';
export { startJob } from './jobs/current.ts';
export { keepPicture } from './looks/picture.ts';
export { PICTURES } from './repository.ts';
export { TOOLS } from './tool.ts';
export type { PlaceToSee } from './types.ts';

const TIDY_MS = 12 * 60 * 60_000;
const CLOSE_AFTER_MS = 3000;
const FIRST_TIDY_MS = 5 * 60_000;

type Tell = (agentId: string, text: string) => unknown;
let tell: Tell = () => {};
export const setTell = (given: Tell) => {
  tell = given;
};

export async function finishJob(agentId: string, end: JobEnd) {
  const job = endJob(agentId);
  if (!job?.folders.size) return null;
  const changes = await changesOf(job, job.title || 'New work');
  void showChanges(agentId, job, changes, end);
  const shown = changes.find(({ folder }) => folder.id === job.shown)?.folder;
  return shown?.seen ? { folderId: shown.id, seen: shown.seen } : null;
}

export const OPS = {
  'folder-looks': (input: unknown) => looksOf(folderSchema.parse(input).folderId),
  'folder-go': (input: unknown) => goTo(goToSchema.parse(input), tell),
  'folder-freely'(input: unknown) {
    const { agentId, folderId, isOn } = freelySchema.parse(input);
    setFreely(agentId, folderId, isOn);
    return { folders: freeFolders() };
  },
  'folder-free': () => ({ folders: freeFolders() }),
};

useFolders({ freely, keepBefore, asked });
closeOpenCards();
setTimeout(() => void closeLeftOver().catch(() => {}), CLOSE_AFTER_MS).unref();
setTimeout(() => void tidyAll(), FIRST_TIDY_MS).unref();
setInterval(() => void tidyAll(), TIDY_MS).unref();
