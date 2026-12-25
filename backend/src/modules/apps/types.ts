export type FetchOptions = NonNullable<Parameters<typeof fetch>[1]>;

export type AppRule = 'always' | 'ask' | 'never';

export interface CatalogApp {
  id: string;
  name: string;
  url: string;
  words: string;
}
export interface ConnectedApp {
  id: string;
  name: string;
  url: string;
  at: number;
  bots: string[];
  label?: string;
  open?: boolean;
  out?: boolean;
  rules?: Record<string, Record<string, AppRule>>;
  seen?: string[];
}
export interface NewApp {
  id: string;
  name: string;
  url: string;
  label?: string;
}
export type AnyApp = CatalogApp | ConnectedApp | NewApp;

export interface JoiningApp {
  name: string;
  label: string;
  at: number;
  bots: string[];
  stopped: boolean;
  stop(): void;
}

export interface AppClient {
  id: string;
  secret: string;
  how: string;
}
export interface AppAccess {
  client: AppClient;
  token: string;
  revoke: string;
  resource?: string;
}
export interface TokenSet {
  access: string;
  refresh: string;
  until: number;
  at: number;
}
export type SavedSignIn = AppAccess & TokenSet;

export interface SignInServer {
  issuer?: string;
  authorization_endpoint: string;
  token_endpoint: string;
  registration_endpoint?: string;
  revocation_endpoint?: string;
  code_challenge_methods_supported?: string[];
  scopes_supported?: string[];
  token_endpoint_auth_methods_supported?: string[];
  authorization_response_iss_parameter_supported?: boolean;
}
export interface ProtectedResource {
  resource?: string;
  authorization_servers?: string[];
  scopes_supported?: string[];
}
export type Discovered =
  { open: true } | { open?: undefined; meta: SignInServer; resource: string; scope: string };

export interface SignInFlow {
  id: string;
  state: string;
  verifier: string;
  page: string;
  issuer: string;
  needsIss: boolean;
  auth: AppAccess;
  used?: boolean;
  timer: NodeJS.Timeout;
  done: Promise<void>;
  finish(): void;
  fail(error: Error): void;
}
export type SignInStart = { open: true } | { open?: undefined; page: string; done: Promise<void> };
export type SignInEnd = { ok: true; id: string; text?: undefined } | { ok: false; id?: string; text: string };

export interface AppTool {
  name: string;
  title?: string;
  description?: string;
  inputSchema?: unknown;
  annotations?: { title?: string; readOnlyHint?: boolean; destructiveHint?: boolean };
}
export interface ToolContent {
  type: string;
  text?: string;
  data?: string;
  mimeType?: string;
  name?: string;
  uri?: string;
  resource?: { text?: string };
}
export interface ToolAnswer {
  content?: ToolContent[];
  structuredContent?: unknown;
  isError?: boolean;
}
export interface ToolPage {
  tools?: AppTool[];
  nextCursor?: string;
}
export interface Greeting {
  protocolVersion?: string;
  serverInfo?: { name?: string; title?: string };
}
export interface AppSession {
  id: string;
  version: string;
  name: string;
}
export interface RpcAnswer {
  id?: number;
  result?: unknown;
  error?: { message?: string };
}

export interface BriefApp {
  id: string;
  name: string;
  has: boolean;
}
export type AskStatus = 'ask' | 'choose' | 'wait' | 'in' | 'no' | 'gone';
export interface AppAsk {
  status: AskStatus;
  app: BriefApp | null;
  why: string;
  question: string;
  options: BriefApp[];
  bots: string[];
  fault: string;
  picked?: boolean;
}
export interface AppAskCard {
  type: 'app-ask';
  ask?: AppAsk;
}

export interface AskRequest {
  app?: unknown;
  why?: unknown;
  question?: unknown;
  options?: unknown[];
}
export interface ToolsRequest {
  app?: string;
  tools?: unknown;
}
export interface UseRequest {
  app?: string;
  tool?: unknown;
  input?: string | Record<string, unknown>;
}
export interface LookRequest {
  app?: string;
  tool?: string;
  input?: unknown;
  exact?: boolean;
}
export interface AskReply {
  id: string;
  act?: string;
  app?: unknown;
  bots?: string[];
}
export interface ConnectRequest {
  id?: string;
  link?: string;
  bots?: string[];
  another?: boolean;
}
