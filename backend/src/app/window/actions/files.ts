import fs from 'node:fs';
import path from 'node:path';
import * as Files from '../../../lib/files.ts';
import * as Platform from '../../../lib/platform.ts';
import { downloads } from '../../../lib/downloads.ts';
import { PORT } from '../../../lib/rpc.ts';
import { filesOfBot, findFile } from '../findFile.ts';

const LARGEST_DRAWING = 40e6;
const PNG = '\x89PNG\r\n\x1a\n';

interface WrittenPath {
  path?: unknown;
  agentId?: unknown;
}

const uploads = new Set<string>();

function saveDrawing(x: { data?: unknown }) {
  const data = Buffer.from(String(x.data || ''), 'base64');
  if (data.length > LARGEST_DRAWING || data.subarray(0, 8).toString('latin1') !== PNG)
    throw new Error('That is not a picture');
  const folder = downloads();
  for (let count = 1; ; count++) {
    const file = path.join(folder, `Brok drawing${count > 1 ? ' ' + count : ''}.png`);
    try {
      fs.writeFileSync(file, data, { flag: 'wx' });
      return { path: file };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    }
  }
}
function trash(x: WrittenPath) {
  if (!path.isAbsolute(String(x.path || ''))) throw new Error('Could not find that file');
  const file = findFile(x.path, x.agentId);
  if (!fs.statSync(file).isFile()) throw new Error('Only files can go to the Trash from here');
  Platform.trash(file);
  return { path: file };
}
function reveal(x: WrittenPath & { open?: unknown }) {
  const file = findFile(x.path, x.agentId);
  if (x.open && !Platform.runsWhenOpened(file)) Platform.open(file);
  else Platform.reveal(file);
  return { ok: true, path: file };
}
function beginUpload(x: { agentId?: string; name?: string; size?: number }) {
  const upload = Files.begin(
    { agentId: x.agentId, fileName: x.name, sizeBytes: x.size },
    `http://127.0.0.1:${PORT}`,
  );
  uploads.add(upload.uploadToken);
  return { token: upload.uploadToken, url: upload.put.url };
}
function finishUpload({ token }: { token: string }) {
  if (!uploads.delete(token)) throw new Error('Upload expired');
  const file = Files.complete(token);
  if (!file.alias) throw new Error('Upload failed');
  return { path: file.alias, name: file.fileName, type: file.contentType };
}

export const FILES = {
  'bot-files': (x: WrittenPath) => filesOfBot(x.agentId),
  folder: (x: WrittenPath) => Files.folder(String(x.path || '')),
  'save-drawing': saveDrawing,
  trash,
  reveal,
  'upload-begin': beginUpload,
  'upload-done': finishUpload,
};
