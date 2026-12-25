export interface ServerSpec {
  type?: 'http' | 'sse';
  url?: string;
  headers?: Record<string, string>;
  command?: string;
  args?: string[];
  env?: Record<string, string>;
}
export interface StoredServer extends ServerSpec {
  enabled?: boolean;
  bots?: string[];
  addedAt?: number;
}
export type StoredServers = Record<string, StoredServer>;
export interface GivenServer {
  type?: string;
  url?: string;
  headers?: Record<string, string>;
  command?: string;
  args?: unknown[];
  env?: Record<string, string>;
}
export interface PastedServers extends GivenServer {
  name?: string;
  mcpServers?: Record<string, GivenServer>;
  servers?: Record<string, GivenServer>;
}
export interface NamedServer {
  name: string;
  spec: ServerSpec;
}
export interface ServerChange {
  enabled?: unknown;
  bots?: string[] | null;
}
