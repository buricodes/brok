import type { PageNode } from '../webRead/index.ts';

export interface Condition {
  is: string;
  value?: string | number;
}

export interface Item {
  key: string;
  text: string;
}

export interface PagePart {
  path: string;
  sig: string;
  text: string;
  tag?: string;
}

export interface Seen {
  text: string;
  at: number;
  met?: boolean;
  keys?: string[];
  count?: number;
}

export type Look = [at: number, result: number];

export interface WatchEvent {
  at: number;
  line: string;
  told: boolean;
}

export interface WatchFault {
  kind: string;
  text: string;
  at: number;
}

export interface WatchedThing {
  agentId: string;
  name: string;
  kind: string;
  url?: string;
  host?: string;
  app?: string;
  appName?: string;
  tool?: string;
  input?: unknown;
  from?: string;
  words?: string;
  part?: string;
  sig?: string;
  how?: string;
  number?: boolean;
  every: number;
  then?: string;
}

export interface Watch extends WatchedThing {
  id: string;
  createdAt: number;
  on: boolean;
  cond: Condition;
  seen: Seen;
  looks: Look[];
  events: WatchEvent[];
  nextAt?: number;
  noisy?: string[];
  told?: number[];
  fails?: number;
  fault?: WatchFault;
  offSince?: number;
}

export interface WatchDraft extends WatchedThing {
  id: string;
  at: number;
  status: string;
  cond: Condition;
  conds: Condition[];
  text?: string;
  title?: string;
  items?: Item[] | null;
  parts?: PagePart[];
  picture?: boolean;
  shot?: number;
  named?: boolean;
  partMoved?: boolean;
  missed?: string;
  fault?: string;
  row?: string;
  watchId?: string;
  already?: boolean;
}

export interface Reading {
  text: string;
  items?: Item[] | null;
  until?: number;
  url?: string;
  title?: string;
  lost?: boolean;
}

export interface WindowReading extends Reading {
  url: string;
  title: string;
  status: number;
  found: boolean;
  password?: boolean;
  parts?: PagePart[];
  part?: string;
  sig?: string;
  picture?: string;
  error?: string;
}

export interface Verdict {
  moved: boolean;
  tell: boolean;
  added: string[];
  gone: string[];
  met: boolean;
  blind?: boolean;
}

export interface ChangeWords {
  line: string;
  from: string;
  to: string;
  gone?: string[];
  added?: string[];
}

export interface WatchRequest {
  link?: string;
  part?: string;
  app?: string;
  tool?: string;
  input?: unknown;
  from?: string;
  words?: string;
  name?: string;
  when?: string;
  value?: string | number;
  every?: number;
  then?: string;
}

export interface DraftChange {
  id: string;
  part?: string;
  is?: string;
  value?: string | number;
  every?: number;
  agentId?: string;
  then?: string;
  name?: string;
}

export interface WatchChange {
  is?: string;
  value?: string | number;
  every?: number;
  then?: string;
  name?: string;
  agentId?: string;
  on?: boolean;
}

export type RunBot = (agentId: string, text: string, onDone: (went: boolean, said?: string) => void) => void;
export type LeaveNote = (agentId: string, name: string, said: string) => void;

export interface QuickReading extends Reading {
  doc?: PageNode;
  url: string;
  title: string;
}

export interface PageAsked {
  url?: string;
  part?: string;
  sig?: string;
  number?: boolean;
}

export type Described = WatchedThing & Partial<Pick<Watch, 'seen'> & Pick<WatchDraft, 'text'>>;
export type Choosable = Pick<WatchedThing, 'kind' | 'part'> & { text?: string; items?: unknown };
