export interface DockerAnswer {
  ok: boolean;
  out: string;
  err: string;
}

export interface Ports {
  novnc: number | null;
  cdp: number | null;
}

export interface SharedBox {
  name: string;
  cdp: number;
}

export interface Cookie {
  name: string;
  value: string;
  domain: string;
  path: string;
  secure?: boolean;
  httpOnly?: boolean;
  session?: boolean;
  expires?: number;
  sameSite?: string;
  priority?: string;
  partitionKey?: unknown;
}

export interface BrowserPage {
  id?: string;
  type?: string;
  url?: string;
  webSocketDebuggerUrl?: string;
}
