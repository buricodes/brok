import { oneFileSchema, saveEntriesSchema, saveFilesSchema } from '../../../../shared/chatFiles.ts';
import * as ChatFiles from '../../../modules/chatFiles/index.ts';
import { shownFile } from '../files.ts';
import { readInput } from '../input.ts';

const GONE = 'That file is not there any more';

function fileAt(place: string) {
  const file = shownFile(place);
  if (!file) throw new Error(GONE);
  return file;
}
const fileIn = (input: unknown) => fileAt(readInput(oneFileSchema, input).place);

export const CHAT_FILES = {
  async 'file-facts'(input: unknown) {
    const file = shownFile(readInput(oneFileSchema, input).place);
    return { facts: file && (await ChatFiles.factsOf(file)) };
  },
  'file-table': (input: unknown) => ChatFiles.readTable(fileIn(input)),
  'file-archive': (input: unknown) => ChatFiles.readArchive(fileIn(input)),
  async 'files-save'(input: unknown) {
    const { places } = readInput(saveFilesSchema, input);
    const files = places.map(shownFile).filter(file => file !== null);
    if (!files.length) throw new Error(GONE);
    return { saved: await ChatFiles.saveCopies(files), missing: places.length - files.length };
  },
  'archive-save': (input: unknown) => {
    const { place, ids } = readInput(saveEntriesSchema, input);
    return ChatFiles.saveEntries(fileAt(place), ids);
  },
};
