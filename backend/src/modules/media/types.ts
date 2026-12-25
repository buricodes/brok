export type Kind = 'image' | 'video';
export type ProviderId = 'openai' | 'google' | 'fal' | 'replicate';
export type Shape = 'square' | 'landscape' | 'portrait';

export interface Provider {
  name: string;
  keyUrl: string;
  image: string;
  video: string;
  note: string;
}

export interface MediaSettings {
  image?: string;
  video?: string;
  models?: Record<string, string>;
}
export interface MediaChange {
  image?: string;
  video?: string;
  models?: Record<string, unknown>;
}

export interface MediaRequest {
  prompt?: unknown;
  provider?: string;
  aspect?: unknown;
  width?: number;
  height?: number;
  seconds?: unknown;
  reference?: string;
  image?: string;
}
export interface Order extends MediaRequest {
  prompt: string;
  seconds?: number;
}

export interface MadeFile {
  buf: Buffer;
  ext: string;
}
export type Maker = (order: Order, shape: Shape | null, key: string) => Promise<MadeFile>;
