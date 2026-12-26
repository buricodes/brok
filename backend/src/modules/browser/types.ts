import type { McpAnswer } from '../../lib/mcpServer.ts';

export interface BrowserTool {
  name: string;
  description?: string;
  inputSchema?: object;
}
export type Given = Record<string, unknown>;
export interface Driver {
  list: () => Promise<BrowserTool[]>;
  call: (name: string, given: Given) => Promise<McpAnswer>;
  stop: () => void;
  isOver: () => boolean;
}
export interface Step {
  tool: string;
  given: Given;
}
