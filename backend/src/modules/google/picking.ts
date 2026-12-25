import { call } from './account/call.ts';
import { FileGone, SignedOut } from './account/errors.ts';
import { comeBack, openPicker } from './account/signIn.ts';
import { isReachable } from './access.ts';
import { kindOf } from './kinds.ts';
import { allFiles, clearSignedOut, markSignedOut, putFile, saveAndTell, tellWindow } from './repository.ts';
import type { DriveFile, FileInfo, GoogleFile, PickedFiles } from './types.ts';

const ADDED_IS_NEWS_MS = 60_000;
const LOOK_AGAIN_MS = 5 * 60_000;
const lastPick = { fault: '', added: 0, at: 0 };
let lookedAt = 0;

export const pickFault = () => lastPick.fault;
export const justAdded = () => (Date.now() - lastPick.at < ADDED_IS_NEWS_MS ? lastPick.added : 0);
export const clearFault = () => {
  lastPick.fault = '';
};

async function describeFile(id: string, account: string): Promise<FileInfo | null> {
  const file = await call<DriveFile>(
    account,
    'www.googleapis.com',
    `/drive/v3/files/${encodeURIComponent(id)}?fields=id,name,mimeType,modifiedTime,trashed&supportsAllDrives=true`,
  );
  const kind = kindOf(file.mimeType);
  if (!kind || file.trashed) return null;
  return { id: file.id, kind, name: file.name, account, editedAt: Date.parse(file.modifiedTime) || 0 };
}

async function addPicked({ email, ids }: PickedFiles) {
  clearSignedOut(email);
  for (const id of ids) {
    const info = await describeFile(id, email).catch(() => null);
    if (!info) continue;
    putFile(info, { at: Date.now() });
    lastPick.added++;
  }
  lastPick.at = Date.now();
  if (!lastPick.added)
    lastPick.fault = ids.length
      ? 'Those files could not be opened. Pick sheets, documents or slides.'
      : 'No file was picked.';
  saveAndTell();
}

export function startPicking() {
  lastPick.fault = '';
  lastPick.added = 0;
  const picked = openPicker();
  tellWindow();
  picked.then(addPicked).catch((error: Error) => {
    lastPick.fault = error.message;
    tellWindow();
  });
}

async function refreshFile(file: GoogleFile) {
  try {
    const info = await describeFile(file.id, file.account);
    if (info) Object.assign(file, info, { gone: undefined });
    else file.gone = true;
  } catch (error) {
    if (error instanceof FileGone) file.gone = true;
    if (error instanceof SignedOut) markSignedOut(file.account);
  }
}

export async function refreshFiles() {
  if (Date.now() - lookedAt < LOOK_AGAIN_MS) return;
  lookedAt = Date.now();
  for (const file of allFiles()) if (isReachable(file)) await refreshFile(file);
  saveAndTell();
}

function titleFor(count: number) {
  if (!count) return 'Google is connected';
  return count === 1 ? 'Your file is in Brok' : `${count} files are in Brok`;
}

export async function landing(query: URLSearchParams) {
  const end = await comeBack(query);
  if (!end.ok) return { ok: false, title: 'Nothing was added', text: end.text };
  return {
    ok: true,
    title: titleFor(end.count),
    text: 'You can close this page and go back to Brok.',
  };
}
