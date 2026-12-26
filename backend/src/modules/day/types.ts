import type { IdeaChoice, StoredSummary } from './ideaTypes.ts';

export type Category = 'build' | 'watch' | 'learn' | 'admin' | 'talk' | 'social' | 'other';
export type Activity = Category | 'away';
export type Minutes = Record<string, number>;
export type Span = [start: number, end: number];

export interface SeenWindow {
  app: string;
  title?: string;
  share?: number;
  front?: boolean;
}
export interface SeenScreen {
  name?: string;
  display?: number;
  builtIn?: boolean;
  main?: boolean;
  w?: number;
  h?: number;
  windows?: SeenWindow[];
}
export interface Sample {
  t: number;
  idle?: number;
  locked?: boolean;
  front?: { app?: string; title?: string; secret?: boolean } | null;
  screens?: SeenScreen[];
}

export type StoredWindow = [app: string, title: string, share: number, front: 0 | 1];
export type StoredScreen = [display: string | number, windows: StoredWindow[]];
export interface SeenRow {
  t: number;
  p?: undefined;
  i: number;
  l: 0 | 1;
  f: [app: string, title: string] | null;
  s: StoredScreen[];
}
export interface PausedRow {
  t: number;
  p: 1;
  i?: undefined;
  l?: undefined;
  f?: undefined;
  s?: undefined;
}
export type StoredRow = SeenRow | PausedRow;

export interface Moment {
  app: string | null;
  cat: Activity;
  title?: string;
  display?: string | number | null;
  paused?: boolean;
  side?: boolean;
}
export interface Segment {
  start: number;
  end: number;
  app: string | null;
  cat: Activity;
  title: string;
  display: string | number | null;
  paused?: boolean;
  onscreen?: boolean;
}
export interface LaneSegment extends Segment {
  app: string;
}
export type Lanes = Record<string, LaneSegment[]>;
export interface Segments {
  segments: Segment[];
  lanes: Lanes;
  rows: number;
}

export interface Totals {
  byCat: Minutes;
  byApp: Minutes;
  active: number;
  away: number;
}
export interface Pair {
  a: string;
  b: string;
  n: number;
}
export interface FocusBlock {
  start: number;
  end: number;
  main: string;
  apps: Minutes;
}
export interface Stretch {
  app: string | null;
  cat: Activity;
  start: number;
  end: number;
}
export interface Run {
  cat: string;
  start: number;
  end: number;
  paused?: boolean;
}
export interface Video {
  site: string;
  title: string;
  min: number;
}
export interface DayMeeting {
  start: number;
  end: number;
  title: string;
  calendar?: boolean;
}
export interface Usual {
  days: number;
  active: number;
  focus: number;
  switches: number;
  byCat: Minutes;
}
export interface TrimmedSegment {
  start: number;
  end: number;
  app: string | null;
  cat: Activity;
  title: string | undefined;
  display: string | number | undefined;
  onscreen: boolean | undefined;
  paused: boolean | undefined;
}
export interface AppInfo {
  name: string;
  cat: Category;
  catBy: 'user' | 'brok';
}
export interface Day {
  date: string;
  rows: number;
  now: number | null;
  first: number | null;
  last: number | null;
  active: number;
  away: number;
  byCat: Minutes;
  byApp: Minutes;
  onScreen: Minutes;
  focus: number;
  focusGoal: number;
  blocks: FocusBlock[];
  longest: FocusBlock | null;
  switches: number;
  switchesByHour: number[];
  pairs: Pair[];
  videos: Video[];
  meetings: DayMeeting[];
  stretches: Stretch[];
  paused: { start: number; end: number }[];
  runs5: Run[];
}
export interface FullDay extends Day {
  segments: TrimmedSegment[];
  lanes: ({ id: string; segments: TrimmedSegment[] } & Partial<Display>)[];
  apps: Record<string, AppInfo>;
  runs3: Run[];
  usual: Usual | null;
}

export interface NudgeAction {
  label: string;
  do: 'ok' | 'focus' | 'quiet_today' | 'snooze';
  min?: number;
}
export interface NewNudge {
  kind: 'focus' | 'switch' | 'watch';
  app: string | null;
  title: string;
  sub: string;
  actions: NudgeAction[];
  after?: number;
}
export interface Nudge extends NewNudge {
  id: string;
  at: number;
}
export interface Live {
  app: string | null;
  since: number;
  lastAt: number;
  focusSince: number | null;
  focusLast: number;
  meetingAt?: number;
  front?: string;
  switches?: number[];
}

export interface Display {
  name: string;
  builtIn: boolean;
  main: boolean;
  w?: number;
  h?: number;
  seen: number;
}
export interface Pause {
  until: number | null;
}
export interface DayMemory {
  never: string[];
  cats: Record<string, Category>;
  mine: Record<string, Category>;
  summaries: Record<string, StoredSummary>;
  ideas: Record<string, IdeaChoice>;
  quiet: Record<string, number>;
  displays: Record<string, Display>;
  seen: Record<string, boolean>;
  goal: number;
  nudgeAfter: number;
  nudgesOff?: boolean;
  nudgeOnly?: string[];
  switchNudgeOff?: boolean;
  calendar?: boolean;
  videoTitles?: boolean;
  paused?: Pause | null;
  nudge?: Nudge | null;
  lastNudge?: number;
  off?: boolean;
}
export type SavedDayMemory = Partial<Omit<DayMemory, 'paused'>> & { paused?: Pause | true | null };

export interface NewSettings {
  nudgeAfter?: unknown;
  nudgesOff?: unknown;
  goal?: unknown;
  nudgeOnly?: unknown;
  switchNudgeOff?: unknown;
  videoTitles?: unknown;
  calendar?: unknown;
}

export interface CalendarEvent {
  title: string;
  start: number;
  end: number;
  who: string[];
  where: string;
  link: string;
}
export interface FoundEvent {
  title?: string;
  allDay?: boolean;
  start: number;
  end: number;
  attendees?: string[];
  location?: string;
  url?: string;
  notes?: string;
}
