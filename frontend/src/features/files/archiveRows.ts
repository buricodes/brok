import type { ArchiveEntry } from '@shared/chatFiles.ts';

export interface ArchiveRow {
  key: string;
  name: string;
  depth: number;
  isFolder: boolean;
  size: number;
  ids: number[];
}

interface Folder {
  folders: Map<string, Folder>;
  files: ArchiveEntry[];
}

const emptyFolder = (): Folder => ({ folders: new Map(), files: [] });
const byName = new Intl.Collator('en-GB', { numeric: true, sensitivity: 'base' }).compare;
const stepsOf = ({ path }: ArchiveEntry) => path.split('/').filter(Boolean);
const nameOf = (entry: ArchiveEntry) => stepsOf(entry).at(-1) ?? entry.path;

function put(root: Folder, entry: ArchiveEntry) {
  let folder = root;
  for (const step of stepsOf(entry).slice(0, -1)) {
    const next = folder.folders.get(step) ?? emptyFolder();
    folder.folders.set(step, next);
    folder = next;
  }
  folder.files.push(entry);
}

function rowsIn({ folders, files }: Folder, inside: string, depth: number): ArchiveRow[] {
  const folderRows = [...folders]
    .sort(([a], [b]) => byName(a, b))
    .flatMap(([name, folder]) => {
      const key = `${inside}${name}/`;
      const own = rowsIn(folder, key, depth + 1);
      const ownFiles = own.filter(({ isFolder }) => !isFolder);
      const ids = ownFiles.flatMap(row => row.ids);
      const size = ownFiles.reduce((sum, row) => sum + row.size, 0);
      return [{ key, name, depth, isFolder: true, size, ids }, ...own];
    });
  const fileRows = files
    .map(entry => ({ entry, name: nameOf(entry) }))
    .sort((a, b) => byName(a.name, b.name))
    .map(({ entry: { id, size }, name }) => ({
      ...{ key: `file ${id}`, name, depth, isFolder: false, size, ids: [id] },
    }));
  return [...folderRows, ...fileRows];
}

export function archiveRows(entries: ArchiveEntry[]) {
  const root = emptyFolder();
  for (const entry of entries) put(root, entry);
  return rowsIn(root, '', 0);
}
