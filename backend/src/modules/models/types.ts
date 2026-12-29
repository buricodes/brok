export type Place = 'plan' | 'key' | 'local' | 'server';
export type PlanOut = 'wait' | 'key' | 'local';
export type ClaudeFamily = 'opus' | 'sonnet' | 'haiku';
export type ByFamily = Record<string, string> & Record<ClaudeFamily, string>;

export interface Choice {
  via: Place;
  model: string;
  provider?: string;
  account?: string;
}
export type ModelWish = Partial<Choice>;
export type QuickChoice = Pick<Choice, 'via'> & Partial<Choice>;

export interface Described {
  via: Place;
  model: string;
  provider: string;
  account: string;
  name: string;
  where: string;
}

export interface Brain {
  apiProvider?: string;
  apiModel?: string;
  apiKey?: string;
  apiBaseUrl?: string;
  source?: string;
}
export interface ApiRun {
  kind: 'api';
  brain: Brain;
  lane: string;
  isSmall?: boolean;
  room?: number;
}
export interface ClaudeRun {
  kind: 'claude';
  lane: string;
  model: string;
  env: Record<string, string>;
  account?: string;
  slim?: boolean;
}
export type Run = ApiRun | ClaudeRun;
export type Resolved = Omit<Described, 'model' | 'account'> & Run & { standIn: boolean };

export interface WaitingMessage {
  at: number;
  row: string;
}
export interface LimitNote {
  resetAt: number;
  key?: boolean;
  later?: boolean;
  sentAt?: number;
  byKey?: boolean;
}

export type ToolInput = Record<string, unknown>;
export interface TextBlock {
  type: 'text';
  text: string;
}
export interface ThoughtBlock {
  type: 'thinking' | 'redacted_thinking';
  thinking?: string;
  signature?: string;
  data?: string;
}
export interface ToolUseBlock {
  type: 'tool_use';
  id: string;
  name: string;
  input: ToolInput;
}
export interface ToolResultBlock {
  type: 'tool_result';
  tool_use_id: string;
  content: string | Block[];
  is_error?: boolean;
}
export interface PictureBlock {
  type: 'image';
  source: { type: string; media_type: string; data: string };
}
export interface PictureLinkBlock {
  type: 'image_url';
  image_url: { url: string };
}
export type Block =
  TextBlock | ThoughtBlock | ToolUseBlock | ToolResultBlock | PictureBlock | PictureLinkBlock;

export interface AskedTool {
  id: string;
  type: string;
  function: { name: string; arguments: string };
}
export interface UserMessage {
  role: 'user';
  content: string | Block[];
}
export interface AssistantMessage {
  role: 'assistant';
  content: string | Block[] | null;
  tool_calls?: AskedTool[];
}
export interface ToolMessage {
  role: 'tool';
  tool_call_id: string;
  content: string;
}
export type Message = UserMessage | AssistantMessage | ToolMessage;

export interface ApiUsage {
  input_tokens?: number;
  output_tokens?: number;
  cache_read_input_tokens?: number;
  cache_creation_input_tokens?: number;
}

export interface ToolSpec {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  isEager?: boolean;
}
export interface OwnTool extends ToolSpec {
  brok?: undefined;
  run: (input: never, about: Talk) => unknown;
}
export interface BrokTool extends ToolSpec {
  brok: true;
}
export type Tool = OwnTool | BrokTool;
export interface ToolCall {
  id: string;
  name: string;
  args: ToolInput;
}
export interface Answer {
  text: string;
  calls: ToolCall[];
}

export interface SystemText {
  type: string;
  text: string;
  cache_control?: { type: string };
}
export interface StepTalk {
  system: string | SystemText[];
  history: Message[];
  brain?: Brain | null;
  model?: string;
  signal?: AbortSignal;
  request?: { max_tokens?: number; [more: string]: unknown } | null;
  keepThoughts?: boolean;
  onText: (part: string) => void;
  onTextEnd: () => void;
  onInput?: (call: { index: number; name: string }, part: string) => void;
  onUsage?: (model: string, usage: ApiUsage) => void;
}
export interface Talk extends StepTalk {
  isSmall?: boolean;
  room?: number;
  signal: AbortSignal;
  cwd: string;
  env?: Record<string, string>;
  brokTools: ToolSpec[];
  callBrok: (name: string, input: ToolInput) => Promise<string>;
  approve: (tool: string, input: ToolInput) => Promise<{ behavior: string; message?: string }>;
  clean?: (result: string, folders: string[]) => string;
  guard?: (tool: string, input: ToolInput, result: string) => string | null | undefined;
  onTool: (name: string, input: ToolInput) => unknown;
  onToolDone: (handle: never, worked: boolean, result: string) => void;
  takeWaiting?: () => string;
}

export interface LocalModel {
  id: string;
  gb: number;
  tools: boolean;
  thinks: boolean;
}
export interface OllamaLook {
  at: number;
  running: boolean;
  version: string;
  models: LocalModel[];
}
