import type { SocketClient } from 'ws';
import type { WriteStream } from 'node:fs';

export type MeetingKind = 'meeting' | 'one' | 'interview';
export type MeetingHost = 'notch' | 'window' | 'visit';
export type MeetingState = 'live' | 'writing' | 'done' | 'failed';
export type Gap = [from: number, to: number];

export interface NoteRow {
  mine: number | null;
  text: string;
  at: number;
  todo?: string;
}
export interface NoteSection {
  key: string;
  title: string;
  rows: NoteRow[];
}
export interface Todo {
  id: string;
  task: string;
  who: string;
  when: string;
  at: number;
  bot: string;
  given: string;
  done: boolean;
}
export interface Notes {
  line: string;
  next: string;
  sections: NoteSection[];
  todo: Todo[];
}
export interface Mail {
  to: string;
  subject: string;
  body: string;
}
export interface Meeting {
  id: string;
  title: string;
  kind: string;
  app: string;
  host: MeetingHost;
  at: number;
  secs: number;
  state: MeetingState;
  pad: string;
  marks: number[];
  people: Record<string, string>;
  notes: Notes | null;
  link?: string;
  gaps?: Gap[];
  error?: string;
  mail?: Mail;
  endedAt?: number;
  paused?: boolean;
  mic?: boolean;
  call?: boolean;
}
export interface MeetingSettings {
  auto: boolean;
  never: string[];
  keepAudio: boolean;
}
export interface NewMeetingSettings {
  auto?: unknown;
  never?: unknown;
  keepAudio?: unknown;
}
export interface SeenCall {
  app?: string;
  title?: string;
  on?: unknown;
}
export interface NewMeeting {
  host?: MeetingHost;
  title?: string;
  kind?: string;
  app?: string;
  link?: string;
}

export interface SpokenSegment {
  ch: number;
  sp: number;
  at: number;
  end: number;
  text: string;
  from?: string;
}
export interface JoinedLine {
  from?: string;
  key: string;
  at: number;
  end: number;
  text: string;
}
export interface Line extends JoinedLine {
  who: string;
}

export interface Hears {
  mic: boolean | null;
  call: boolean | null;
}
export interface LiveMeeting {
  meeting: Meeting;
  segments: SpokenSegment[];
  unfinished: Record<number, SpokenSegment[]>;
  paused: boolean;
  mic: boolean;
  call: boolean;
  hears: Hears;
  host: MeetingHost;
  channels: number;
  recording: WriteStream;
  line: WebSocket | null;
  recorder: SocketClient | null;
  waiting: Buffer<ArrayBuffer>[];
  fails: number;
  lines: number;
  heardTo: number;
  heardAt: number;
  audioAt: number;
  trouble?: string;
  stopping?: boolean;
  settled?: () => void;
  saving?: NodeJS.Timeout;
  keepingAlive?: NodeJS.Timeout;
}
export interface PhoneLine {
  startsAt: number;
  number: number;
  channels: number;
}
export interface LiveChanges {
  pad?: unknown;
  title?: unknown;
  kind?: unknown;
  mic?: unknown;
  call?: unknown;
  paused?: unknown;
  hears?: Partial<Hears>;
}

export interface WrittenRow {
  note?: unknown;
  text?: unknown;
  at?: unknown;
  task?: unknown;
  who?: unknown;
  when?: unknown;
  bot?: unknown;
}
export type WrittenNotes = {
  title?: unknown;
  line?: unknown;
  next?: unknown;
  people?: Record<string, unknown>;
} & Partial<Record<'summary' | 'decisions' | 'todo' | 'open', WrittenRow[]>>;
