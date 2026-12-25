import type { Lighter } from '../routines/types.ts';
import type { ApiUsage } from '../models/types.ts';

export interface DailyChange {
  was: string;
  set: string;
  at: number;
}
export interface FreshStart {
  was?: undefined;
  set?: undefined;
  at: number;
}
export type Saving = DailyChange | FreshStart;

export interface DayOfWork {
  day: number;
  bots: Record<string, number>;
  botRuns: Record<string, number>;
  sources: Record<string, number>;
  runs: number;
  tokens: number;
}

export interface LoggedLine {
  type?: string;
  timestamp?: string;
  message?: {
    id?: string;
    model?: string;
    usage?: ApiUsage;
    content?: string | { type: string; text: string }[];
  };
}

interface TipBase {
  id: string;
  bot: string;
}
interface RoutineTip extends TipBase {
  name: string;
}
export interface DailyTip extends RoutineTip {
  kind: 'daily';
  status: 'on' | 'ask';
  when?: string;
  quiet?: number;
  of?: number;
  less?: number;
}
export interface LightTip extends RoutineTip, Omit<Lighter, 'status'> {
  kind: 'light';
  status?: string;
  share: number;
  steps?: number;
  script?: undefined;
}
export interface LongTip extends TipBase {
  kind: 'long';
  status: 'busy' | 'ask' | 'on';
  tokens?: number;
}
export type Tip = DailyTip | LightTip | LongTip;

export interface BackfilledRow {
  at: number;
  agentId: string;
  source: string;
  costUsd: number;
  input: number;
  cacheRead: number;
  cacheWrite: number;
  output: number;
  ms: number;
  ok: boolean;
  backfilled: boolean;
}
