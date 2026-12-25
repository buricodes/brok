export type Inline =
  | string
  | { kind: 'bold' | 'italic' | 'struck'; content: Inline[] }
  | { kind: 'link'; address: string; content: Inline[] }
  | { kind: 'picture'; address: string; name: string }
  | { kind: 'code'; text: string; isPath: boolean }
  | { kind: 'box'; block: BoxedBlock };

export type BoxedBlock =
  | { kind: 'code'; info: string; source: string; place: number }
  | { kind: 'drawing'; source: string; isWhole: boolean };

export type Block =
  | BoxedBlock
  | { kind: 'heading'; level: number; content: Inline[] }
  | { kind: 'rule' }
  | { kind: 'quote'; content: Inline[] }
  | { kind: 'list'; isOrdered: boolean; items: Inline[][] }
  | { kind: 'table'; head: Cell[]; align: string[]; rows: Cell[][] }
  | { kind: 'paragraph'; lines: Inline[][] };

export interface Cell {
  text: string;
  content: Inline[];
}
