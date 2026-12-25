import type { Spot } from '@shared/composer.ts';
import type { ShownFile } from '@/lib/files.ts';
import type { TeamMate } from '@/components/TeamFace.tsx';
import type { ThingShelf } from './things/ThingShelf.ts';

export interface ComposerNews {
  bot: TeamMate;
  mainBot: string;
  isLive: boolean;
  model: string;
  films: string;
}

export interface QuoteThing {
  id: number;
  quote: { who: string; text: string };
}
export interface SpotThing {
  id: number;
  spot: Spot;
}
export interface FileThing extends ShownFile {
  id: number;
  name: string;
  thumb?: string;
  done?: number;
  pasted?: string;
  words?: number;
  start?: string;
  isNew?: boolean;
}
export type Thing = QuoteThing | SpotThing | FileThing;

export const isFile = (thing: Thing): thing is FileThing => !('quote' in thing) && !('spot' in thing);
export const isUploading = (thing: Thing) => isFile(thing) && !thing.path;

export interface Dictating {
  active: () => boolean;
  stop: () => Promise<boolean>;
  cancel: () => void;
  leave: () => void;
  sent: (words: string) => void;
}

export interface ComposerHandle {
  look: () => void;
  words: () => string;
  write: (words: string) => void;
  focus: () => void;
  checkSpelling: (isOn: boolean) => void;
  send: () => Promise<boolean | undefined>;
  addFiles: (files: File[]) => Promise<void>;
  addFolders: (paths: string[]) => Promise<void>;
  addPaste: (text: string) => Promise<void>;
  takeTransfer: (transfer: DataTransfer) => boolean;
  removeThing: (id: number) => void;
  pasteBack: (id: number) => void;
  addQuote: (who: string, words: string, longest?: number) => boolean;
  pointAt: () => Promise<void>;
  dictation: Dictating;
}

export interface ComposerTools {
  onReady: (handle: ComposerHandle) => void;
  onLeave: (words: string) => void;
  shelf: ThingShelf;
  onNote: (note: string) => void;
  onAdd: (anchor: Element) => void;
  onModel: (anchor: Element) => void;
  onFilmHow: () => void;
  closeMenu: () => void;
  saveDraft: () => void;
  onDraft: () => void;
  keepDraftFor: (botId: string, words: string) => void;
  openedBot: () => string;
  isChatOpen: () => boolean;
  isWorking: () => boolean;
  takeBotFile: (files: File[]) => boolean;
  pathOf?: (file: File) => string;
}
