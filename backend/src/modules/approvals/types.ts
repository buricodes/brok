import type { CardMessage, Row, RowBody } from '../../types/data.ts';

export type ToolInput = Record<string, unknown>;

export type Level = 'free' | 'ask' | 'never';
export type RuleGroup = 'commands' | 'files' | 'web' | 'browser' | 'apps';

export interface RuleMatch {
  tool?: string;
  cmds?: string[][];
  notMain?: boolean;
  files?: string;
  words?: boolean;
  groups?: RuleGroup[];
  reads?: boolean;
  key?: string;
}

export interface Rule {
  id: string;
  bots: string[];
  does: string;
  level: Level;
  m: RuleMatch;
  words: string;
  from: string;
  at: number;
  uses?: number;
  lastAt?: number;
}

export interface NewRule {
  bots?: string[];
  does: string;
  level: Level;
  m: RuleMatch;
  words?: string;
  from?: string;
}

export interface RuleHit {
  level: Level;
  rule: Rule;
  unsure?: boolean;
}

export interface OfferedRule {
  text: string;
  m?: RuleMatch;
  only?: Level;
}

export interface Offer {
  what: OfferedRule[];
  how: Level[];
  set?: (how: Level) => unknown;
}

export interface AppAction {
  name: string;
  does: string;
  known?: boolean;
  reads: boolean;
  rule: 'always' | 'ask' | 'never';
  set?: (how: Level) => unknown;
}

export interface Action {
  agentId: string;
  tool: string;
  input: ToolInput;
  app: AppAction | null;
}

export type Decision = { behavior: 'allow'; updatedInput: ToolInput } | { behavior: 'deny'; message: string };

export interface Verdict {
  verdict: 'allow' | 'ask';
  reason: string;
  said?: unknown;
}

export interface AskRequest {
  command: string;
  summary: string;
  reason?: string;
  said?: unknown;
  shell?: boolean;
  key?: string;
  what?: string;
  offer?: Offer | null;
}

export type ApprovalStatus = 'pending' | 'approved' | 'denied' | 'always' | 'expired';

export interface KeptRule {
  id: string;
  who: string;
  does: string;
  how: Level;
}

export interface Approval {
  requestId: string;
  status: ApprovalStatus;
  surface: string;
  command: string;
  summary: string;
  title: string;
  cardDescription: string;
  createdAtMs: number;
  updatedAtMs?: number;
  offer?: { what: { text: string; only: string }[]; how: Level[]; one: boolean };
  rule?: KeptRule | null;
  ruleGone?: boolean;
}

export type CardRow<Card> = Row & { body: RowBody & { message: CardMessage & Card } };
export type ApprovalRow = CardRow<{ approval: Approval }>;

export interface Alert {
  id: string;
  ts: number;
  kind: string;
  level: string;
  botId?: string;
  botName: string;
  title: string;
  message: string;
  page?: string;
  item?: string;
  from?: string;
  to?: string;
  url?: string;
  about?: string;
}

export interface PendingItem {
  id: string;
  ts: number;
  kind: string;
  botId: string;
  botName: string;
  summary: string;
  requestId: string;
  said?: string;
}

export interface AskedField {
  id?: unknown;
  name?: unknown;
  label?: unknown;
  type?: unknown;
  required?: unknown;
  placeholder?: unknown;
  defaultValue?: unknown;
  source?: unknown;
  secret?: unknown;
  options?: (string | { value?: unknown; label?: unknown })[];
}

export interface FormField {
  id: string;
  label: string;
  type: string;
  required?: boolean;
  placeholder?: string;
  defaultValue?: string;
  source?: string;
  secret?: boolean;
  options?: { value: string; label: string }[];
}

export interface FormAsk {
  title?: unknown;
  instruction?: unknown;
  fields?: AskedField[];
  picture?: unknown;
  button?: unknown;
}

export type FormValues = Record<string, string | undefined>;

export interface QuestionAsk {
  question: string;
  options?: (string | { label: string; description?: string })[];
  multi_select?: boolean;
}

export interface OpenQuestion {
  at: number;
  ask: string;
  next: number;
  n: number;
  fails?: number;
}

export interface QuestionDay {
  day: string;
  n: number;
}

export interface Reminder {
  status: 'ask' | 'going' | 'done' | 'left' | 'gone';
  title: string;
  text: string;
  options: { label: string; note: string }[];
  pick: number;
  why: string;
  after: string[];
  asked: number;
  how: string;
  chose?: number;
  yours?: boolean;
}
export type ReminderRow = CardRow<{ again: Reminder }>;

export interface BlockedSite {
  host: string;
  at: number;
  by: string;
}

export interface HarmlessText {
  key: string;
  at: number;
}

export interface FoundTrick {
  from: number;
  to: number;
  text: string;
  before: string;
  hit: string;
  after: string;
}

export interface TrickSource {
  kind: string;
  key: string;
  host?: string;
  from?: string;
  cut?: boolean;
}

export interface Trick {
  id: string;
  kind: string;
  host: string;
  from: string;
  key: string;
  before: string;
  hit: string;
  after: string;
  cut?: boolean;
  status: string;
}
export type TrickRow = CardRow<{ trick: Trick }>;
