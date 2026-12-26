export type RunReason = 'schedule' | 'manual' | 'retry' | 'caught' | 'email' | 'webhook' | 'trial';

export interface RoutineRun {
  id: string;
  startedAt: number;
  reason: string;
  status: string;
  finishedAt?: number;
  why?: string;
  quiet?: boolean;
  costUsd?: number;
  light?: boolean;
  fetched?: number;
  fresh?: number;
}

export interface Condition {
  known?: boolean;
  from?: string[];
  about?: string[];
  file?: boolean;
}

export interface Mishap {
  kind: string;
  what: string;
  site: string;
  url: string;
  app: string;
  mail: string;
}

export interface Hold extends Mishap {
  tries: number[];
  since: number;
  missed: number;
  next: number;
  extra?: string;
  skip?: boolean;
  was?: number;
}

export interface UsualRun {
  costUsd: number;
  ms: number;
  runs: number;
}

export interface TrialRun {
  costUsd: number;
  ms: number;
  fetched?: number;
  fresh?: number;
  said: string;
}

export interface Lighter {
  status?: string;
  at?: number;
  since?: number;
  why?: string;
  fault?: string;
  breaks?: number;
  normal?: UsualRun | null;
  normalSaid?: string;
  trial?: TrialRun;
}

export interface Routine {
  id: string;
  agentId: string;
  name: string;
  prompt: string;
  schedule: string;
  isEnabled: boolean;
  createdAt: number;
  runs: RoutineRun[];
  triggerDescription?: string;
  lastCheck?: number;
  lastMorning?: string;
  lastMailAt?: number;
  onceDone?: boolean;
  hookHash?: string;
  hookSecret?: boolean;
  when?: Condition;
  passed?: number;
  calls?: { at: number; text: string }[];
  hold?: Hold;
  failStreak?: { since: number; count: number };
  recent?: { at: number; ok: boolean; said: string }[];
  lighter?: Lighter;
  reminder?: string;
}

export interface NewRoutine {
  reminder?: string;
  name: string;
  prompt: string;
  schedule: string;
  description?: string;
  when?: unknown;
}

export interface RoutineChange {
  name?: string;
  prompt?: string;
  schedule?: string;
  isEnabled?: boolean;
  description?: string;
  when?: unknown;
}

export interface Mail {
  id: string;
  from?: string;
  subject: string;
  at: string | number | Date;
  snippet?: string;
  file?: boolean;
  account?: string;
}

export type OnDone = (went: boolean, said?: string) => void;
export type StartTurn = (agentId: string, text: string, onDone?: OnDone, transcriptId?: string) => void;
export type RunNow = (id: string, why?: RunReason, extra?: string) => string | undefined;
export type Report = (agentId: string, name: string, said?: string) => void;
