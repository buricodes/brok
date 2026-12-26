import type { FoundThing, TalkJob } from '../../../shared/talks.ts';

export interface Lookup {
  id: string;
  agentId: string;
  title: string;
  step: string;
  startedAt: number;
  state: TalkJob['state'];
  row?: string;
}
export interface Found extends FoundThing {
  at: number;
}
export interface Research {
  task: string;
  agentId: string;
  signal: AbortSignal;
  onStep: (step: string) => void;
}
export interface ResearchUse {
  costUsd?: number;
  input?: number;
  output?: number;
}
export interface Findings {
  text: string;
  things: { name: string; link: string }[];
}
