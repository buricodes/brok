export type TaskState = 'next' | 'work' | 'need' | 'held' | 'open' | 'done';

export interface PlanStep {
  id?: string;
  t: string;
  v?: string;
  s: string;
  at?: number;
}

export interface TrailStep {
  k: string;
  w: string;
  at: number;
  n: number;
  s: string;
}

export interface TaskFile {
  path: string;
  name: string;
  at: number;
}

export interface TaskNote {
  at: number;
  t: string;
  me?: boolean;
}

export interface Task {
  id: string;
  name: string;
  description: string;
  status: string;
  state?: TaskState;
  createdAt: number;
  updatedAt?: number;
  startedAt?: number;
  sentAt?: number;
  doneAt?: number;
  pinnedAt?: number;
  order?: number;
  auto?: boolean;
  own?: boolean;
  ticked?: boolean;
  picking?: boolean;
  from?: string;
  result?: string;
  why?: string;
  ask?: string;
  prev?: { state: TaskState; ask?: string; why?: string };
  trail?: TrailStep[];
  files?: TaskFile[];
  plan?: PlanStep[];
  log?: TaskNote[];
  inbox?: string[];
  unreadPreview?: string;
  unreadAt?: number;
  unreadEntryId?: string;
}

export interface Job {
  taskId?: string;
  text: string;
  at: number;
  trail: TrailStep[];
  files: TaskFile[];
  plan?: PlanStep[];
  made?: number;
  timer?: NodeJS.Timeout;
  adopted?: boolean;
  stopped?: boolean;
  swap?: boolean;
}

export interface Workers {
  busy: (agentId: string) => boolean;
  stop: (agentId: string) => void;
  start: (agentId: string, text: string, prompt: string) => void;
  say: (agentId: string, text: string) => unknown;
  answer: (agentId: string, entryId: string, value: string) => unknown;
}

export interface TaskChange {
  id?: string;
  name?: string;
  description?: string;
  status?: string;
  note?: string;
  steps?: unknown;
  step?: unknown;
}

export interface Pending {
  id: string;
  botId: string;
  kind: string;
  ts: number;
  summary?: string;
  said?: string;
}

export interface Option {
  t: string;
  d?: string;
  act: string;
  v?: string | number;
  main?: boolean;
}

export interface Need {
  kind: string;
  pid?: string;
  ask: string;
  opts: Option[];
}

export interface Takeover {
  instruction?: string;
}

export interface PlanInput {
  todos?: { content?: string; activeForm?: string; status?: string }[];
  subject?: string;
  activeForm?: string;
  taskId?: string | number;
  status?: string;
}

export interface MoveAsked {
  id?: string;
  text?: string;
}

export interface MoveAnswer {
  text?: string;
  undo?: boolean;
}

export interface BoardTask {
  id: string;
  live?: boolean;
  agentId: string;
  name: string;
  brief: string;
  state: string;
  ask: string;
  askKind?: string;
  pid?: string;
  opts: Option[];
  plan: PlanStep[];
  trail: TrailStep[];
  log: Task['log'];
  files: { path: string; name: string }[];
  step: { verb: string; rest: string; kind: string };
  startedAt?: number;
  createdAt?: number;
  doneAt?: number;
  result: string;
  ticked?: boolean;
  from: string;
  picking?: boolean;
  order: number;
  note?: string;
  after: string;
}
