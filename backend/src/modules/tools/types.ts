import type { Agent } from '../../types/data.ts';
import type { ToolInput, ToolSpec } from '../models/types.ts';

export interface BotTool extends ToolSpec {
  run: (agentId: string, given: never) => unknown;
}

export interface NewBotWish {
  name: string;
  purpose: string;
  instructions: string;
  color?: string;
  shape?: string;
}
export interface BotChange {
  name?: string;
  purpose?: string;
  instructions?: string;
}
export interface BotHooks {
  createBot: (wish: NewBotWish) => Agent;
  updateBot: (id: string, change: BotChange & { shape?: string; color?: string }) => unknown;
  sendToBot: (agentId: string, text: string, fromAgentId: string) => unknown;
}

export interface AlertExtra {
  kind?: string;
  level?: string;
  [more: string]: unknown;
}

export interface RpcMessage {
  id?: string | number | null;
  method?: string;
  params?: { protocolVersion?: string; name?: string; arguments?: ToolInput };
}

export interface PermissionCheck {
  tool_name: string;
  input?: ToolInput;
}
export interface FileToSend {
  path: string;
  caption?: string;
}
export interface RoutineWish {
  name: string;
  prompt: string;
  schedule: string;
  description?: string;
  only_when?: unknown;
}
export interface RoutineEdit extends Partial<RoutineWish> {
  id: string;
  enabled?: boolean;
}
export interface Notice {
  title?: string;
  message: string;
  priority?: boolean;
}
export interface TextConversation {
  chat: string;
  unread?: number;
  messages: { at: string; from: string; text: string }[];
}

export interface Connector {
  name: string;
  id: string;
  url: string;
  type: string;
  connected: boolean;
  needsAuth: boolean;
  source: 'claude.ai' | 'plugin' | 'user';
}
