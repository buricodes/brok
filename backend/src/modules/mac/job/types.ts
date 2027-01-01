import type { MacStep } from '../../../../shared/macWork.ts';
import type { Config } from '../../../types/config.ts';
import type { Hearing } from './early/hearing.ts';
import type { ClaudeLine } from './plan/claudeLine.ts';
import type { Frame, Mark, Pointed, Screen, ScreenItem, ScreenShot } from '../types.ts';

export type Mind = Config & { isOnPlan?: boolean };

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
  id?: string;
  name?: string;
  input?: unknown;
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

export interface Stuck {
  steps: string;
  screen: string;
  times: number;
}

export interface Dropdown {
  item: ScreenItem;
  isChosen?: boolean;
  isTried?: boolean;
}

export interface Job {
  id: string;
  mind: Mind;
  claude?: ClaudeLine;
  agentId: string;
  goal: string;
  beganAt: number;
  startedAt: number;
  doing: string;
  steps: string[];
  way?: string[];
  followsWay?: string;
  acts: MacStep[];
  card?: string;
  isDropped?: boolean;
  steers: string[];
  isToldMore?: boolean;
  agreedSends?: Set<string>;
  agreedDeletes?: Set<string>;
  files: string[];
  wrote?: Set<string>;
  copied?: string;
  sayings?: Saying[];
  screen: Screen;
  numbered?: ScreenItem[] | undefined;
  unseen?: 'opened' | 'changed' | undefined;
  shot: (ScreenShot & { pid?: number }) | null;
  closeUp?: Frame | null;
  dropdown?: Dropdown | undefined;
  stuck?: Stuck | undefined;
  pointed?: Pointed | null;
  line: string;
  linePid?: number;
  typed: boolean;
  rounds: number;
  thinkMs: number;
  stepsMs: number;
  aheadMs: number;
  lookMs: number;
  ownWindow?: string;
  hearing?: Hearing;
  opensFirst?: string;
  openedFirst?: string;
  hasOpened?: boolean;
  typedEarly?: string;
  isIdle?: boolean;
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
  args: { doing?: unknown; steps?: unknown; endsWith?: unknown; done?: unknown; report?: unknown };
}

export interface Report {
  done: boolean;
  report: string;
  files?: string[];
}
