import type { PageMaps } from '@shared/pageMaps.ts';

export interface Reading {
  value: unknown;
  at: number;
  error?: string;
}
export type Readings = Record<string, Reading | undefined>;

export interface Given {
  key: string;
  maps?: PageMaps;
  pictures?: string;
  isPrint?: boolean;
  data: Readings;
  state: Record<string, unknown>;
}

export type FromBrok =
  | { type: 'data'; data: Readings }
  | { type: 'mode'; on: boolean }
  | { type: 'pin'; no: number }
  | { type: 'pins'; keep: number[] }
  | { type: 'top'; y: number }
  | { type: 'light'; on: boolean };

export type ReadData = (name: string) => unknown;
export type DataListener = (read: ReadData) => void;
