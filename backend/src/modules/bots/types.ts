import type { AppIcon } from '../hire/types.ts';
import type { Condition } from '../routines/types.ts';

export type NewBackground =
  | { kind: 'file'; path: string; title: string }
  | { kind: 'link'; url: string; title: string }
  | { kind: 'text'; text: string; title: string };
export type BackgroundItem = NewBackground & { id: string; at: number };

export interface Cap {
  day: number;
  month: number;
}
export interface CapChange {
  day?: unknown;
  month?: unknown;
}
export interface ControlState {
  pausedAll: boolean;
  paused: Record<string, number>;
  caps: Cap;
  botCaps: Record<string, Cap>;
}
export interface Stop {
  reason: string;
  kind: 'paused' | 'cap';
}

export interface BotRoutine {
  name: string;
  prompt: string;
  schedule: string;
  when?: Condition;
}
export interface BotSkill {
  name: string;
  description: string;
  content: string;
}

export interface ReadyBot {
  id: string;
  topic: string;
  words: RegExp;
  name: string;
  shape: string;
  color: string;
  kind: string;
  purpose: string;
  what: string;
  first: string;
  apps: AppIcon[];
  instructions: string;
  routines: BotRoutine[];
}

export interface BotFile {
  name: string;
  purpose: string;
  instructions: string;
  shape: string;
  color: string;
  skills: BotSkill[];
  routines: BotRoutine[];
  odd?: { where: string; before: string; hit: string; after: string }[];
}

export type PrivateKind =
  'email' | 'person' | 'company' | 'phone' | 'address' | 'key' | 'path' | 'link' | 'other';
export interface PrivateText {
  id: string;
  text: string;
  kind: PrivateKind;
}
export interface FoundPrivate extends PrivateText {
  where: string;
  more: number;
  before: string;
  hit: string;
  after: string;
}

export interface NewBot {
  agentId?: string;
  name?: string;
  description?: string;
  title?: string;
  purpose?: string;
  avatarShape?: string;
  avatarColor?: string;
  origin?: string;
}

export interface NewRoom {
  name?: string;
  description?: string;
  memberAgentIds?: string[];
}

export interface PlannedBot {
  key: string;
  name: string;
  renamed: string;
  purpose: string;
  instructions: string;
  colour: string;
  model?: string;
  skills: string[];
  skip: string;
}
export interface TeamPlan {
  name: string;
  tagline: string;
  bots: PlannedBot[];
  rooms: { name: string; description: string; members: string[] }[];
  routines: { name: string; agent?: string; prompt: string; schedule: string }[];
  apps: (string | { name?: string })[];
}

export type RawSchedule =
  | string
  | {
      type?: string;
      time?: string;
      at?: string;
      date?: string;
      when?: string;
      days?: (string | number)[];
      weekdays?: (string | number)[];
      expression?: string;
      cron?: string;
      everyMinutes?: number | string;
    };

export interface Playbook {
  key?: string;
  name?: string;
  summary?: string;
  triggers?: string[];
  instructions?: string;
  steps?: string;
}

export interface TeamAgent {
  key?: string;
  name?: string;
  title?: string;
  description?: string;
  soul?: string;
  instructions?: string;
  prompt?: string;
  model?: string;
  skills?: string[];
  playbooks?: string[];
  appearance?: { color?: string };
}

export interface TeamFile {
  name?: string;
  tagline?: string;
  team?: { name?: string; leader?: string };
  agents?: (TeamAgent | null)[];
  playbooks?: (Playbook | null)[];
  rooms?: { name: string; bulletin?: string; description?: string; members?: string[] }[];
  routines?: {
    name: string;
    agent?: string;
    bot?: string;
    owner?: string;
    prompt?: string;
    instructions?: string;
    schedule?: RawSchedule;
  }[];
  requirements?: { apps?: TeamPlan['apps'] };
}

export interface TeamSource {
  text: string;
  skill: (name: string) => Promise<string | null>;
}

export interface ShareChoice {
  id?: unknown;
  keep?: unknown;
  shape?: string;
  color?: string;
  skills?: boolean;
  routines?: boolean;
}
export interface SharedText {
  where: string;
  text: string;
}
