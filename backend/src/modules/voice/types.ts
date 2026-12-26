export interface HeardWord {
  word: string;
  punctuated_word?: string;
  start: number;
  end: number;
  speaker?: number;
}
export interface Alternative {
  transcript?: string;
  words?: HeardWord[];
}
export interface HeardFile {
  results?: { channels?: { alternatives?: Alternative[] }[] };
}
export interface SpokenRun {
  sp: number;
  at: number;
  end: number;
  text: string;
}

export interface VoiceModel {
  canonical_name: string;
  name?: string;
  languages?: string[];
  metadata?: { accent?: string; image?: string; tags?: string[] };
}
export interface SpokenVoice {
  id: string;
  name: string;
  language: string;
  tone: string;
}
export interface Voice {
  id: string;
  name: string;
  accent: string;
}
export interface SpokenAudio {
  audio: Buffer;
  mimeType: string;
  charStartMs: number[];
  charEndMs: number[];
}

export interface Device {
  name: string;
  usual: string;
}
export interface AudioChoices {
  mic: Device | null;
  speaker: Device | null;
  follow: boolean;
  quiet: boolean;
}
export type SavedAudio = Partial<AudioChoices>;

export type StyleName = 'very casual' | 'casual' | 'formal';
export interface Styles {
  messages: StyleName;
  email: StyleName;
  other: StyleName;
}
export type Snippets = Record<string, string>;
export interface Dictionary {
  words: string[];
  snippets: Snippets;
  learned: string[];
}

export interface Dictation {
  text?: unknown;
  app?: string;
  title?: string;
  before?: string;
  styles?: Partial<Styles>;
  ai?: boolean;
  translateTo?: string;
  agentId?: string;
}
export interface Command {
  instruction?: unknown;
  selected?: string;
  app?: string;
  title?: string;
  before?: string;
}
export interface Foreign {
  id: unknown;
  text?: unknown;
}
export interface Translated {
  language?: string;
  items: { id: string; en: string }[];
}
export interface Polished {
  text: string | null;
}

export type Asked = { language: string; unnamed?: undefined } | { unnamed: true };
export interface Switched {
  switched: boolean;
  language: string;
  done?: boolean;
  message?: string;
}

export type SessionMessage =
  | { case: 'config'; value: { language: string; sampleRateHz?: number } }
  | { case: 'audio'; value: { pcm16: Uint8Array } }
  | { case: 'control'; value: { type: number } };
export type SessionNews = { sessionStarted: true } | { text: string; isFinal: boolean; kind: number };
