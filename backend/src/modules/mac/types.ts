import type { WholePage } from './page/types.ts';

export interface Point {
  x: number;
  y: number;
}

export interface Frame extends Point {
  w: number;
  h: number;
}

export interface MacApp {
  pid?: number;
  name?: string;
  bundleId?: string;
}

export interface FocusedField {
  role?: string;
  label?: string;
  secure?: boolean;
  secureInput?: boolean;
  defaultButton?: string;
  tail?: string;
  selected?: string;
  error?: string;
}

export interface Spot {
  role?: string;
  label?: string;
  own?: boolean;
  error?: string;
}

export interface LiveState {
  app: MacApp | null;
  offLimits?: boolean;
  focused?: FocusedField;
  target?: Spot | null;
  under?: Spot | null;
  line?: string;
  typed?: boolean;
}

export interface ScreenItem extends Frame {
  n?: number;
  role: string;
  label: string;
  value?: string;
  secure?: boolean;
  off?: boolean;
  focused?: boolean;
  selected?: boolean;
  place?: string;
}

export interface Screen {
  app?: string;
  pid?: number;
  bundleId?: string;
  title?: string;
  place?: string;
  offLimits?: boolean;
  closed?: string;
  menus?: string[];
  running?: string[];
  items?: ScreenItem[];
  window?: Frame | null;
  page?: { url?: string };
  hidden?: number;
  error?: string;
}

export interface ScreenShot {
  jpeg: string;
  width: number;
  height: number;
  originX: number;
  originY: number;
  perPixel: number;
  isSame?: boolean;
  error?: string;
}

export interface Mark extends Frame {
  kind: string;
  text: string;
  color: string;
}

export interface PointedItem {
  role: string;
  label: string;
  app: string;
}

export interface Pointed {
  app?: string;
  offLimits?: boolean;
  under?: { role: string; label: string } | null;
  selected?: string;
  selectedIn?: string;
  document?: string;
  documentIn?: string;
  during?: PointedItem[];
  screens?: { place: string; hasMouse: boolean; app: string }[];
  recent?: { app: string; secondsAgo: number }[];
}

export interface Outcome {
  ok?: boolean;
  error?: string;
  stopped?: string;
}

export interface ActAnswer extends Outcome {
  cut?: boolean;
  covered?: { role?: string; label: string };
}

export interface HandsAnswers {
  begin: Outcome & { ownWindow?: string; ownWindowApp?: string };
  end: Outcome;
  wake: Outcome;
  cancel: Outcome;
  handBack: Outcome;
  see: Screen;
  live: LiveState;
  page: WholePage;
  shot: ScreenShot;
  pointed: Pointed;
  act: ActAnswer;
  teach: Outcome & { timeout?: boolean; elsewhere?: Point };
  quiet: Outcome;
  touched: Outcome;
  waiting: Outcome;
  bring: Outcome;
  settle: { escapes?: number };
  draw: Outcome;
  card: Outcome;
}

export interface Step {
  kind: string;
  n?: number;
  name?: string;
  say?: string;
  target?: string;
  screen?: string;
  app?: string;
  text?: string;
  replace?: boolean;
  rich?: boolean;
  copied?: boolean;
  to?: string;
  fill?: boolean;
  html?: string;
  fields?: { n?: number; name?: string; text: string }[];
  keys?: string;
  path?: string[];
  dy?: number;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  toX?: number;
  toY?: number;
  count?: number;
  right?: boolean;
  label?: string;
  mark?: string;
  color?: string;
  ms?: number;
  role?: string;
  place?: string;
  at?: ScreenItem;
}

export type Verdict =
  | { verdict: 'ok' }
  | { verdict: 'refuse'; why: string }
  | { verdict: 'ask'; what: string; key: string; final?: boolean }
  | { verdict: 'shell'; line: string };

export interface Snapshot {
  none?: boolean;
  offLimits?: boolean;
  app: string;
  bundleId?: string;
  pid?: number;
  inFront?: boolean;
  seenAt: number;
  title?: string;
  url?: string;
  tabTitle?: string;
  selection?: string;
  document?: string;
  text?: string;
  tty?: string;
  needsAccessibility?: boolean;
  error?: string;
}
