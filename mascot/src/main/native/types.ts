export interface Point {
  x: number;
  y: number;
}

export interface Frame extends Point {
  w: number;
  h: number;
}

export interface MacApp {
  pid: number;
  name: string;
  bundleId: string;
}

export interface Outcome {
  ok?: boolean;
  error?: string;
  stopped?: string;
  cut?: boolean;
  typed?: number;
  covered?: { role?: string; label: string };
}

export interface Spot {
  pid?: number;
  own?: boolean;
  role?: string;
  label?: string;
  frame?: [number, number, number, number];
}

export interface NumberedItem extends Point {
  role: string;
  label: string;
  secure?: boolean;
  error?: string;
}

export interface FocusedField {
  role?: string;
  label?: string;
  secure?: boolean;
  secureInput?: boolean;
  selected?: string;
  tail?: string;
  frame?: Frame;
}

export interface Touched {
  clicks: number;
  keys: number;
  escapes: number;
  idleMs: number;
  stillMs: number;
  click: Point & { seq: number };
}

export interface WindowItems {
  title?: string;
  window?: Frame;
  items?: { role?: string; label?: string; value?: string; selected?: boolean }[];
  page?: { url?: string; loaded?: boolean };
  error?: string;
}

export interface WholePage {
  title?: string;
  url?: string;
  loaded?: boolean;
  cut?: boolean;
  root?: object;
  error?: string;
}

export interface FocusedWindow {
  title?: string;
  url?: string;
  document?: string;
  selection?: string;
  text?: string;
  error?: string;
}

export interface Selection {
  known: boolean;
  role?: string;
  secure?: boolean;
  editable?: boolean;
  text?: string;
  box?: Frame;
}

export interface UnderPointer {
  pid?: number;
  secure?: boolean;
  window?: Frame;
  file?: string;
  page?: { url: string; title: string };
  link?: { url: string; name: string };
  picture?: { url: string; name: string; frame?: Frame };
}

export interface DragState {
  down: boolean;
  count?: number;
  useful?: boolean;
}

export interface TextLine extends Frame {
  text: string;
}

export interface SeenWindow {
  app?: string;
  pid: number;
  title?: string;
  share?: number;
  front?: boolean;
  frame?: Frame;
}

export interface SeenScreens {
  front?: { app?: string; pid?: number; title?: string; bundleId?: string; secret?: boolean };
  screens?: { id?: number; windows?: SeenWindow[] }[];
  locked?: boolean;
}

export interface SoundSide {
  level: number | null;
  muted: boolean;
  usual: boolean;
}

export interface SoundDevice {
  name: string;
  kind: string;
  mic?: SoundSide;
  speaker?: SoundSide;
}

export interface BarIcon {
  x: number;
  w: number;
}

export interface NativeAnswers {
  access: { status: string };
  activate: Outcome;
  aside: { own: boolean; aside: boolean };
  at: Spot;
  barClick: Outcome;
  barItems: { items?: BarIcon[]; menus?: BarIcon[] };
  chosenFiles: { files: string[] };
  click: Outcome;
  drag: Outcome;
  dragState: DragState;
  focus: FocusedWindow;
  focusField: Outcome & { line?: { x: number; y: number; text: string } };
  focused: FocusedField;
  front: Partial<MacApp>;
  giveWindowBack: Outcome;
  handler: { bundleId: string };
  keepWindow: Outcome;
  key: Outcome;
  lines: { window?: Frame; lines?: TextLine[]; error?: string };
  menu: Outcome;
  micApps: { apps?: { pid: number; bundleId: string }[] };
  ocr: { lines?: TextLine[]; error?: string };
  onScreen: { bundles: string[] };
  page: WholePage;
  place: Outcome;
  press: Outcome;
  taken: Outcome & { tells?: boolean };
  quit: Outcome;
  release: Outcome;
  reveal: Outcome;
  request: Outcome;
  rightHit: Point & { seq: number };
  rightTap: Outcome;
  running: MacApp[];
  screens: SeenScreens;
  scroll: Outcome;
  scrollIn: Outcome;
  scrolled: Point & { dx: number; dy: number; rough: number };
  selection: Selection;
  sound: { devices?: SoundDevice[] };
  soundLevel: Outcome;
  takeWindow: Outcome;
  topBar: { hides: boolean; shown: boolean; menu: boolean; full: boolean; high: number };
  touched: Touched;
  tree: WindowItems;
  type: Outcome;
  typeInto: Outcome & { isLine?: boolean; isUnsure?: boolean };
  under: UnderPointer;
  userWindow: Outcome;
  hover: Outcome;
  wake: Outcome;
  warp: Outcome;
  watch: Outcome;
  where: NumberedItem;
  windows: { count: number };
  windowId: { id?: number; error?: string };
}

export type AskMac = <Name extends keyof NativeAnswers>(name: Name, given?: object) => NativeAnswers[Name];
export type AskMacLater = <Name extends keyof NativeAnswers>(
  name: Name,
  given?: object,
) => Promise<NativeAnswers[Name]>;

export interface MacHelper {
  call(name: string, given: string): string;
  callAsync(name: string, given: string): Promise<string>;
}

export interface TypingContext {
  title?: string;
  selected?: string;
  before?: string;
}

export interface KeyHelper {
  mods(): number;
  trusted(): boolean;
  typeText(text: string): void;
  backspace(count: number): void;
  pressCmdV(): void;
  pressCmdC(): void;
  focusContext(): TypingContext;
}
