import type { Agent } from '../../types/data.ts';
import type { ApiRun, ClaudeRun, Resolved } from '../models/types.ts';

export type WhenDone = (worked: boolean, said?: string) => void;

export interface PendingStep {
  name?: string;
  summary?: string;
  since: number;
}
export interface JobReport {
  pid?: number;
  startedAt: number;
  lastActAt: number;
  isResting?: boolean;
  task: string;
  pending: PendingStep[];
}

export interface Job {
  queue: string[];
  fromUser?: Set<string>;
  done: WhenDone[];
  later: WhenDone[];
  waking?: boolean;
  child?: { kill: (signal?: NodeJS.Signals) => unknown };
  tid?: string | null;
  quiet?: boolean;
  isTidying?: boolean;
  isCut?: boolean;
  asked?: string;
  failed?: boolean;
  isStopped?: boolean;
  note?: ((text: string) => unknown) | null;
  steer?: ((text: string) => boolean) | null;
  info?: () => JobReport;
}
export interface WaitingJob {
  agentId: string;
  text: string;
  done: WhenDone[];
  fresh?: boolean;
  tid?: string;
}
export interface SendOptions {
  rowId?: string;
  fromUser?: boolean;
}

export interface Turn<Brain extends Resolved = Resolved> {
  agent: Agent;
  text: string;
  state: Job;
  hasComputer: boolean;
  fresh: boolean;
  brain: Brain;
}
export interface Engine {
  finish: (agentId: string, state: Job, worked: boolean, said?: string) => void;
  runTurn: (agentId: string, text: string, done?: WhenDone[], fresh?: boolean, tid?: string | null) => void;
}

export type StepInput = Record<string, unknown>;

export interface TokenUse {
  input_tokens?: number;
  output_tokens?: number;
  cache_read_input_tokens?: number;
  cache_creation_input_tokens?: number;
}
export interface ReplyPart {
  type: string;
  id?: string;
  name?: string;
  input?: StepInput;
  text?: string;
  tool_use_id?: string;
  is_error?: boolean;
  content?: string | { text?: string }[];
}
export interface ToolCall {
  id: string;
  name: string;
  input: StepInput;
}
export interface ClaudeEvent {
  type: string;
  subtype?: string;
  isReplay?: boolean;
  session_id?: string;
  model?: string;
  parent_tool_use_id?: string | null;
  message?: { content?: ReplyPart[]; usage?: TokenUse };
  event?: { type: string; delta?: { type: string; text: string } };
  result?: string;
  is_error?: boolean;
  errors?: unknown;
  total_cost_usd?: number;
  usage?: TokenUse;
}
export type ClaudeTurn = Turn<Resolved & ClaudeRun>;
export type ApiTurn = Turn<Resolved & ApiRun>;
