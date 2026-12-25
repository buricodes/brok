export interface NotesFolder {
  path: string;
  name: string;
  count?: number;
  obsidian?: boolean;
  at?: number;
  countedAt?: number;
}

export interface HandStep {
  you: string;
  btn: string;
  key?: string;
  text?: string;
}
export type Step = string | HandStep;
export type Worked<Value> = Value | (() => Value);

export interface Typed {
  value?: unknown;
}
export interface Hint {
  help?: string[];
}
export interface WaitForUser {
  until?: () => unknown;
  extra?: Hint | null;
}

export interface Guide {
  signal: AbortSignal;
  onStop: (undo: () => void) => void;
  step: (index: number) => void;
  steps: (steps: Step[]) => void;
  warn: (text: string) => void;
  after: (text: string) => void;
  progress: (done: number, total: number) => void;
  rest: (ms: number) => Promise<void>;
  you: (wait: WaitForUser) => Promise<Typed | null>;
  saved: (index: number, keep: (value: string) => Promise<unknown>, extra?: Hint) => Promise<void>;
}

export interface SetupInput {
  item: string;
  brain?: string;
  provider?: string;
  address?: string;
  value?: unknown;
}
export interface Plan {
  auto: Worked<Step[] | '' | false>;
  hand: string[];
  none?: Worked<string>;
  cmd?: Worked<string>;
  note?: Worked<string>;
  key?: string;
  address?: boolean;
  run?: (guide: Guide, input: SetupInput) => Promise<void>;
  save?: (value: string, input: SetupInput) => Promise<unknown>;
  check?: () => Promise<void>;
}

export interface Job {
  id: string;
  steps: Step[];
  at: number;
  state: 'run' | 'you' | 'done' | 'error';
  warn: string;
  after: string;
  error: string;
  extra: Hint | null;
  done: number;
  total: number;
  answer: ((typed: Typed | null, isStopped?: boolean) => void) | null;
  stop: () => void;
}
