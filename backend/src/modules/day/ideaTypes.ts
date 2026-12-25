import type { Activity, Span } from './types.ts';

export type IdeaKind = 'batch' | 'checkin' | 'protect';
export interface Candidate {
  id: string;
  kind: IdeaKind;
  app?: string;
  cat?: Activity;
  stretches?: string[];
  totalMin?: number;
  apps?: string[];
  swaps?: number;
  busiestHours?: string[];
  from?: string;
  to?: string;
  minutes?: number;
  on?: string;
  ranges?: Span[];
}
export interface Idea {
  id: string;
  kind: IdeaKind;
  title: string;
  body: string;
  gainMin: number;
  gainText: string;
  why: string[];
  app?: string;
  ranges: Span[];
}
export interface StoredSummary {
  at: number;
  date: string;
  headline: string;
  line: string;
  wins: string[];
  ideas?: Idea[];
}
export interface IdeaChoice {
  state: 'trying' | 'dismissed' | 'kept';
  since?: string;
  at?: number;
  title?: string;
}
export interface Compared {
  label: string;
  sub: string;
  before: number;
  after: number;
  unit: 'min' | 'count';
}
export interface BeforeAfter {
  ideaId: string;
  title: string;
  since: string;
  days: number;
  rows: Compared[];
}
export interface Summary extends Omit<StoredSummary, 'ideas'> {
  ideas: (Idea & { state: string; since: string | null })[];
  beforeAfter?: BeforeAfter | null;
}

export interface WrittenIdea {
  id: string;
  title?: unknown;
  body?: unknown;
  gainMin?: unknown;
  why?: unknown[];
}
export interface WrittenSummary {
  headline?: unknown;
  line?: unknown;
  wins?: unknown[];
  ideas?: WrittenIdea[];
}
