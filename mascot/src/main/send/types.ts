import type { Point } from 'electron';
import type { MacApp, UnderPointer } from '../native/types.ts';

export type FrontApp = Partial<MacApp>;

export interface SentItem {
  kind: 'text' | 'link' | 'files' | 'picture' | 'screen';
  app?: string;
  title?: string;
  pageUrl?: string;
  text?: string;
  url?: string;
  name?: string;
  paths?: string[];
  pictureUrl?: string;
  shot?: string;
}

export interface Bot {
  id: string;
  [detail: string]: unknown;
}

export interface Offer {
  id?: unknown;
  bots: Bot[];
  pick?: string;
  [detail: string]: unknown;
}

export interface MenuJob {
  app: FrontApp;
  title: string;
  raw: string;
  looked: Promise<UnderPointer> | null;
  at: Point;
}

export interface Pill {
  state: 'busy' | 'bad' | 'done';
  text: string;
  undo?: boolean;
}

export interface SendCard {
  offer: Offer;
  inNotch: boolean;
}

export interface SentNote {
  bot?: Bot;
  messageId?: unknown;
  busy?: unknown;
  inNotch: boolean;
}

export interface CardWindow {
  card: (card: SendCard, at?: Point) => void;
  pill: (pill: Pill) => void;
  hide: () => void;
  cardFault: (text: string) => void;
  sent: (note: SentNote) => void;
}

export type NotchView =
  | { mode: 'drop' | 'dropEnd' }
  | { mode: 'failed'; text: string }
  | { mode: 'card'; height: unknown }
  | { mode: 'sent'; bot?: Bot; busy?: unknown };
