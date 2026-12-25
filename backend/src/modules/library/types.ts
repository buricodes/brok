import type { LibraryItem, LibraryKind } from '../../../shared/library.ts';

export type { LibraryKind };

export interface Groups {
  feel?: string;
  topic?: string;
  person?: string;
}

export interface ShelfItem extends LibraryItem {
  g?: Groups;
  words: string;
}

export interface IndexedClip {
  file?: unknown;
  collected?: string;
  handle?: unknown;
  duration_s?: unknown;
  topics?: unknown;
  people?: unknown;
  emotion?: unknown;
  scene?: unknown;
  useWhen?: unknown;
  notes?: unknown;
  proof?: unknown;
}

export interface SentFile {
  file: string;
  bot: string;
  at: number;
}
