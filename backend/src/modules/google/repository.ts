import { db, save } from '../../lib/store.ts';
import * as Transcript from '../../lib/transcript.ts';
import { vault } from '../../lib/vault.ts';
import type { FileInfo, GoogleFile, SavedGoogleSignIn, SavedUndo, Undo } from './types.ts';

const UNDOS_KEPT = 40;
const ROOM = 2;

export const signIns = vault<SavedGoogleSignIn>('google.enc', 'Brok Google');

const filesById = (): Record<string, GoogleFile> => (db.gfiles ??= {});
const signedOut = (): Record<string, boolean> => (db.settings.googleOut ??= {});
const undos = (): Record<string, SavedUndo> => (db.gundo ??= {});

export const tellWindow = () => Transcript.emitStateChanged('', ['gfiles']);
export function saveAndTell() {
  save();
  tellWindow();
}

export const allFiles = () => Object.values(filesById());
export const newestFirst = () => allFiles().sort((one, other) => other.at - one.at);
export function fileWith(id: string) {
  const file = filesById()[id];
  if (!file) throw new Error('That file is not on the list any more.');
  return file;
}
export function putFile(info: FileInfo, extra: Partial<GoogleFile>) {
  const files = filesById();
  const file: GoogleFile = {
    bots: [db.settings.mainAgentId].filter(Boolean) as string[],
    mode: 'ask',
    at: Date.now(),
    ...files[info.id],
    ...info,
    ...extra,
  };
  delete file.gone;
  files[info.id] = file;
  return file;
}
export const removeFile = (id: string) => {
  delete filesById()[id];
};

export const isSignedOut = (email: string) => !!signedOut()[email];
export const markSignedOut = (email: string) => {
  signedOut()[email] = true;
};
export const clearSignedOut = (email: string) => {
  delete signedOut()[email];
};

export const undoOf = (id: string): SavedUndo | undefined => undos()[id];
export const removeUndo = (id: string) => {
  delete undos()[id];
};
export function keepUndo(id: string, file: string, undo: Undo) {
  undos()[id] = { file, ...undo };
  const ids = Object.keys(undos());
  for (const old of ids.slice(0, Math.max(0, ids.length - UNDOS_KEPT))) removeUndo(old);
}

export const nameOfBot = (id: string) => db.agents[id]?.name || 'Brok';
export const onlyBots = (ids?: string[]) =>
  [...new Set(ids || [])].filter(id => db.agents[id] && db.agents[id].kind !== ROOM);
export const allChats = () => Object.entries(db.transcripts || {});
