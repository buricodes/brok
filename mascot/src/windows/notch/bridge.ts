import type { DrawingBridge, Marking } from '../drawing/index.ts';
import type { CardNews } from './card/types.ts';
import type { SendNews } from './send/types.ts';
import type { BarNews } from './topbar/types.ts';
import type { Translation } from './translate/types.ts';

export interface AppTarget {
  bot?: string | null;
  takeover?: string;
  page?: string;
  item?: string | null;
  view?: string;
}
export interface DictationStart {
  lead?: string;
  relaxed?: boolean;
  target?: number;
}
export interface Dropped {
  botId: string;
  html: string;
  text: string;
  link?: string;
  paths: string[];
  files: { name: string; bytes: Uint8Array }[];
}
type Hear<Given = void> = (hear: (given: Given) => void) => void;

export interface MacBridge extends DrawingBridge {
  onCard: Hear<CardNews | null>;
  copyText: (text: string) => void;
  cardSend: (text: string) => void;
  saveCard: (card: { name: string; ext: string; text: string }) => Promise<unknown>;
  cardState: (state: { id: string; done: (boolean | undefined)[]; gone?: boolean }) => void;
  onTalk: Hear;
  onDictateStart: Hear<DictationStart>;
  onCommandStart: Hear<DictationStart>;
  onDictateStop: Hear;
  insertText: (text: string) => void;
  replaceTyped: (from: string, to: string, target: number) => Promise<boolean>;
  polish: (text: string) => Promise<string | null>;
  command: (text: string) => Promise<string | null>;
  liveType: (back: number, text: string) => void;
  setLanguage: (name: string) => void;
  setPointing: (isOn: boolean) => void;
  onTranslate: Hear<Translation | null>;
  setTranslate: (isOn: boolean) => void;
  glow: (isOn: boolean) => void;
  drawMarks: (marks: Marking) => void;
  openCall: () => Promise<unknown>;
  onPickHint: Hear<boolean>;
  onTopBar: Hear<BarNews>;
  topBar: (what: string, value?: unknown) => void;
  log: (message: string) => void;
  setInteractive: (isOn: boolean) => void;
  openApp: (target: AppTarget | null) => void;
  onTour: Hear<boolean>;
  onSounds: Hear<boolean>;
  onCue: Hear<string>;
  onTyped: Hear<string>;
  onReadOut: Hear<string>;
  typeTo: () => void;
  onSendView: Hear<SendNews | null>;
  dropped: (given: Dropped) => void;
  pathOf: (file: File) => string;
  setPanel: (panel: { x: number; y: number; width: number; height: number }) => void;
}

declare global {
  interface Window {
    mascot: MacBridge;
  }
}

export const mac = () => window.mascot;
