import { db, now, save } from '../../lib/store.ts';
import type { NotesFolder } from './types.ts';

const GROUP = 2;

export const isWelcomed = () => !!db.settings.welcomedAt;
export function markWelcomed() {
  db.settings.welcomedAt = now();
  save();
}

export const hasMetUser = () => !!db.settings.metAt;
export function markMet() {
  db.settings.metAt = now();
  save();
}

export const chosenBrain = () => db.settings.welcomeBrain;
export function rememberBrain(brain: string) {
  db.settings.welcomeBrain = brain;
  save();
}

export const wasDockerReady = () => db.settings?.dockerWasReady;
export function rememberDockerReady() {
  if ((db.settings ??= {}).dockerWasReady) return;
  db.settings.dockerWasReady = true;
  save();
}

export const bots = () => Object.values(db.agents).filter(agent => agent.kind !== GROUP);
export const emailAddresses = () => (db.emailAccounts ?? []).map(account => account.address);

export const notesFolder = () => db.settings.notes || null;
export function keepNotesFolder(folder: Omit<NotesFolder, 'at' | 'countedAt'>) {
  db.settings.notes = { ...folder, at: now(), countedAt: now() };
  save();
}
export function keepNotesCount(folder: NotesFolder, count: number) {
  folder.countedAt = now();
  if (count !== folder.count) folder.count = count;
  save();
}
export function forgetNotesFolder() {
  delete db.settings.notes;
  save();
}
