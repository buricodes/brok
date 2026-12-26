import type { DeckLook, SlideBars, SlideContent, SlideTable } from '../../../shared/decks.ts';

export type { DeckLook, SlideBars, SlideTable };
export type Slide = SlideContent & { title: string };

export type OwnSubject = 'tasks' | 'routines' | 'watching' | 'spending';
export interface Source {
  name: string;
  app?: string;
  tool?: string;
  input?: unknown;
  appId?: string;
  link?: string;
  brok?: OwnSubject;
}

export interface PageVersion {
  v: number;
  at: number;
  what: string;
}
export interface PageError {
  v: number;
  text: string;
}
export interface StoredPage {
  id: string;
  agentId: string;
  title: string;
  createdAt: number;
  v: number;
  at: number;
  versions: PageVersion[];
  sources: Source[];
  every?: number;
  look?: number;
  images?: string[];
  isLight?: boolean;
  errors?: PageError[];
  deck?: DeckLook;
  slides?: number;
}
export type NewPage = Omit<StoredPage, 'v' | 'at'>;

export interface Reading {
  value: unknown;
  at: number;
  tried: number;
  error?: string;
  sig?: string;
}
export type Readings = Record<string, Reading>;

export interface TextEdit {
  find?: unknown;
  replace?: unknown;
}
interface PageDraft {
  title?: unknown;
  html?: unknown;
  file?: unknown;
  sources?: unknown;
  images?: unknown;
  maps?: unknown;
  refresh_minutes?: unknown;
}
export type NewPageRequest = PageDraft;
export interface EditPageRequest extends PageDraft {
  id: string;
  edits?: string | TextEdit[];
  what?: unknown;
}

export interface SlideDraft {
  title?: unknown;
  text?: unknown;
  quote?: unknown;
  cover?: unknown;
  points?: unknown[] | null;
  table?: { head: unknown[]; rows: unknown[]; mark?: unknown } | null;
  bars?: { labels?: unknown[]; values?: unknown[]; unit?: unknown; mark?: unknown } | null;
  picture?: unknown;
  alt?: unknown;
  note?: unknown;
}
export interface SlideEdit {
  slide: unknown;
  do: string;
  content?: SlideDraft;
  to?: unknown;
}
export interface NewDeckRequest {
  title?: unknown;
  look?: unknown;
  slides?: unknown;
  images?: unknown;
}
export interface EditDeckRequest {
  id: string;
  edits?: string | SlideEdit | SlideEdit[];
  title?: unknown;
  look?: unknown;
  images?: unknown;
  what?: unknown;
}

export interface PageRequest {
  id: string;
}
