import type { Rectangle } from 'electron';
import type { AskMac, AskMacLater, MacApp, MacHelper, Outcome } from '../native/types.ts';
import type { Job } from './job.ts';
import type { OwnWindow } from './ownWindow.ts';
import type { Mark } from './schema.ts';

export interface PointedItem {
  app: string;
  bundleId: string;
  role: string;
  label: string;
}

export type PointerMood = 'think' | 'press' | 'type' | 'read' | 'move' | 'ask' | 'explain' | 'done';

export interface Pointer {
  x: number;
  y: number;
  label: string;
  mood: PointerMood;
  glide: number;
}

export interface Marking {
  add?: Mark[];
  replace?: boolean;
  forMs?: number;
  clear?: boolean;
}

export interface Showing {
  show: (pointer: Pointer | null) => void;
  mark: (marking: Marking) => void;
  card: (card: object) => void;
}

export interface HandsNeeds extends Showing {
  brokkit: MacHelper;
  selfIds: ReadonlySet<string>;
  lastOther: () => MacApp | null;
  recent?: () => (MacApp & { at: number })[];
  panelRect: () => Rectangle | null;
  pointing?: () => PointedItem[] | null;
}

export interface Tools extends Pick<HandsNeeds, 'panelRect'> {
  ask: AskMacLater;
  askNow: AskMac;
  job: Job;
  ownWindow: OwnWindow;
}

export type Result = Promise<Outcome>;
