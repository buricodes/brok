export interface Reading {
  value: unknown;
  at: number;
  error?: string;
}
export type Readings = Record<string, Reading | undefined>;

export interface Given {
  key: string;
  data: Readings;
  state: Record<string, unknown>;
}

export type FromBrok =
  | { type: 'data'; data: Readings }
  | { type: 'mode'; on: boolean }
  | { type: 'pin'; no: number }
  | { type: 'pins'; keep: number[] }
  | { type: 'top'; y: number };

export type ReadData = (name: string) => unknown;
export type DataListener = (read: ReadData) => void;
