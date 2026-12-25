import type { Agent } from '../../types/data.ts';

export interface Memory {
  id: string;
  text: string;
  agentId: string;
  createdAt: number;
  status?: 'proposed';
}

export interface PendingMemory {
  id: string;
  kind: 'memory';
  botName: string;
  botId: string;
  summary: string;
  ts: number;
}

export interface Pulse {
  at: number;
  from: string;
  to: string;
}
export interface ShownStep {
  at: number;
  botId: string;
  name: string;
  summary: string;
  kind: string;
}

export interface MapNode {
  id: string;
  type: 'bot' | 'room' | 'hub' | 'memory' | 'item' | 'routine' | 'note';
  name: string;
  detail?: string;
  purpose?: string;
  main?: boolean;
  color?: string;
  shape?: string;
  quiet?: boolean;
  at?: number;
  kind?: string;
  file?: string;
  section?: string;
}
export type LinkKind = 'leaf' | 'team' | 'hub' | 'own' | 'weave';
export interface MapLink {
  source: string;
  target: string;
  kind: LinkKind;
}

export interface MapClip {
  file?: string;
  type?: string;
  topics?: string[];
  scene?: string[];
}

export type BotRef = Pick<Agent, 'id'>;
