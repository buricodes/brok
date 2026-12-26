import type { Config } from '../../../types/config.ts';
import type { Mark, Pointed, Screen, ScreenShot } from '../types.ts';

export interface Saying {
  id: string;
  text: string;
  marks?: { add: Mark[] };
}

export interface Block {
  type: string;
  text?: string;
  screen?: boolean;
  source?: { type: string; media_type: string; data: string };
  content?: Block[];
  tool_use_id?: string;
  is_error?: boolean;
  cache_control?: { type: string };
}

export interface Message {
  role: string;
  content: string | Block[];
  tool_call_id?: string;
}

export interface Spending {
  costUsd: number;
  input: number;
  cacheRead: number;
  cacheWrite: number;
  output: number;
}

export interface Job {
  id: string;
  mind: Config;
  agentId: string;
  goal: string;
  beganAt: number;
  startedAt: number;
  doing: string;
  steps: string[];
  steers: string[];
  files: string[];
  sayings?: Saying[];
  screen: Screen;
  shot: (ScreenShot & { pid?: number }) | null;
  pointed?: Pointed | null;
  line: string;
  linePid?: number;
  typed: boolean;
  rounds: number;
  thinkMs: number;
  failsInARow: number;
  saidNo: boolean;
  waiting: boolean;
  pausing?: boolean;
  stopped: string;
  abort: AbortController;
  escWatch?: NodeJS.Timeout;
  folder: string;
  use: Spending;
}

export interface DriverCall {
  id: string;
  name: string;
  args: { doing?: unknown; steps?: unknown; done?: unknown; report?: unknown };
}

export interface Report {
  done: boolean;
  report: string;
  files?: string[];
}
