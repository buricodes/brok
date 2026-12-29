export const ON_DISK = 'disk';
export const isSource = (value: unknown): value is string => /^(disk|\d{2,5})$/.test(String(value ?? ''));

export type Weights = 'gguf' | 'safetensors' | 'other';

export interface OnDisk {
  id: string;
  repository: string;
  folder: string;
  file: string;
  weights: Weights;
  library: string;
  gb: number;
  room: number;
  tools: boolean;
}
export interface Program {
  name: string;
  file: string;
  runs: (model: OnDisk) => boolean;
  start: (model: OnDisk, at: { port: number; key: string; room: number }) => string[];
  settings?: (key: string) => Record<string, string>;
  nameFor?: (model: OnDisk) => string;
}
export interface Runnable {
  model: OnDisk;
  program: Program;
  file: string;
}
export interface InServer {
  id: string;
  port: string;
  server: string;
}
export interface Wanted {
  id: string;
  source: string;
  signal: AbortSignal;
}
export interface Awake {
  base: string;
  model: string;
  key: string;
  release: () => void;
  explain: () => Promise<string>;
}
