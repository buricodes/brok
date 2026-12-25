export type FileKind = 'sheet' | 'doc' | 'slides';
export type FileMode = 'ask' | 'free' | 'read';

export interface FileInfo {
  id: string;
  kind: FileKind;
  name: string;
  account: string;
  editedAt: number;
}
export interface GoogleFile extends FileInfo {
  bots: string[];
  mode: FileMode;
  at: number;
  made?: string;
  changedAt?: number;
  changedBy?: string;
  gone?: boolean;
}

export type Cell = unknown;
export type Cells = Cell[][];
export interface SheetTab {
  name: string;
  rows: number;
  cols: number;
}
export interface SheetPart {
  tab: string;
  row: number;
  col: number;
  w: number;
  values: Cells;
  was: Cells;
  sent?: Cells;
}
export interface OutsideFormula {
  at: string;
  v: string;
}
export interface SheetPlan {
  parts: SheetPart[];
  count: number;
  risky: boolean;
  reach: OutsideFormula[];
}
export interface WordSwap {
  find: string;
  with: string;
}
export interface TextPiece {
  t?: string;
  was?: string;
  now?: string;
}
export interface TextSpot {
  segs: TextPiece[];
  end?: boolean;
}
export interface TextPlan {
  rev?: string;
  list: WordSwap[];
  add: string;
  spots: TextSpot[];
  count: number;
  risky?: undefined;
}
export type Plan = SheetPlan | TextPlan;

export interface GridCell {
  v: string;
  was?: string;
  chg?: boolean;
}
export interface GridRow {
  n: number;
  head: boolean;
  cells: GridCell[];
}
export interface Grid {
  tab: string;
  cols: string[];
  rows: GridRow[];
}
export interface SheetPicture {
  grids: Grid[];
  reach: OutsideFormula[];
  count: number;
  more: number;
}
export interface TextPicture {
  spots: TextSpot[];
  count: number;
}
export type Picture = SheetPicture | TextPicture;

export interface SheetUndo {
  parts: SheetPart[];
  list?: undefined;
}
export interface TextUndo {
  list: WordSwap[];
  parts?: undefined;
}
export type Undo = SheetUndo | TextUndo;
export type SavedUndo = Undo & { file: string };

export type ChangeStatus = 'ask' | 'saving' | 'done' | 'no' | 'gone' | 'unsure' | 'undone';
export interface ChangeAsk extends Partial<SheetPicture>, Partial<TextPicture> {
  status: ChangeStatus;
  file: string;
  name: string;
  kind: FileKind;
  link: string;
  why: string;
  risky: boolean;
  fault: string;
  auto: boolean;
  count: number;
  undo?: boolean;
  always?: boolean;
}
export interface ChangeCard {
  type: 'gfile-change';
  ask: ChangeAsk;
}

export interface GivenCells {
  range?: unknown;
  values?: unknown;
}
export interface ReadRequest {
  file?: unknown;
  range?: unknown;
  formulas?: unknown;
}
export interface ChangeRequest {
  file?: unknown;
  why?: unknown;
  cells?: GivenCells | GivenCells[];
  replace?: { find?: unknown; with?: unknown }[];
  append?: unknown;
}
export interface MakeRequest {
  kind?: unknown;
  name?: unknown;
}
export interface ChangeReply {
  id?: unknown;
  agentId?: unknown;
  act?: string;
}

export interface GoogleClient {
  id: string;
  secret: string;
}
export interface GoogleTokens {
  access: string;
  refresh: string;
  until: number;
  scope: string;
}
export type SavedGoogleSignIn = GoogleTokens & { client: GoogleClient };
export interface PickedFiles {
  email: string;
  ids: string[];
}
export interface PickFlow {
  state: string;
  verifier: string;
  page: string;
  client: GoogleClient;
  used?: boolean;
  res(picked: PickedFiles): void;
  rej(error: Error): void;
  timer: NodeJS.Timeout;
}
export type PickEnd =
  { ok: true; count: number; text?: undefined } | { ok: false; count?: undefined; text: string };
export interface CallOptions {
  method?: string;
  body?: unknown;
  again?: boolean;
}

export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime: string;
  trashed?: boolean;
}
export interface SheetProperties {
  sheets: { properties: { title: string; gridProperties?: { rowCount?: number; columnCount?: number } } }[];
}
export interface SheetValues {
  valueRanges?: { values?: Cells }[];
}
interface TextRun {
  textRun?: { content?: string };
}
export interface DocBlock {
  paragraph?: { elements: TextRun[] };
  table?: { tableRows: { tableCells: { content?: DocBlock[] }[] }[] };
}
export interface DocBody {
  content?: DocBlock[];
}
export interface DocTab {
  documentTab?: { body?: DocBody };
  childTabs?: DocTab[];
}
export interface GoogleDoc {
  revisionId?: string;
  tabs?: DocTab[];
  body?: DocBody;
}
export interface SlideText {
  textElements?: TextRun[];
}
export interface SlideElement {
  shape?: { text?: SlideText };
  table?: { tableRows?: { tableCells?: { text?: SlideText }[] }[] };
  elementGroup?: { children?: SlideElement[] };
}
export interface GoogleSlides {
  revisionId?: string;
  slides?: { pageElements?: SlideElement[] }[];
}
