import type { FilmPart, TimedPart } from '../../../shared/film.ts';
import type { Camera } from './camera.ts';

export type { FilmPart, TimedPart };

export interface Size {
  width: number;
  height: number;
}
export interface Spot {
  x: number;
  y: number;
}

export type FilmStatus = 'filming' | 'stopped' | 'ready';
export interface OpenedPage {
  url?: string;
  path?: string;
}
export interface StoredFilm extends Partial<Size> {
  id: string;
  title: string;
  status: FilmStatus;
  parts: (FilmPart & Partial<TimedPart>)[];
  at: number;
  turn?: number;
  why: string;
  file?: string;
  seconds?: number;
  open?: OpenedPage;
}

export type Key = 'Enter' | 'Tab' | 'Escape' | 'ArrowDown' | 'ArrowUp' | 'ArrowLeft' | 'ArrowRight' | 'Space';
export interface AimedAction {
  kind: 'click' | 'hover' | 'scroll' | 'see';
  target: string;
}
export interface FieldAction {
  kind: 'type' | 'choose';
  text: string;
  target: string;
}
export interface PressAction {
  kind: 'press';
  key: Key;
}
export interface WaitAction {
  kind: 'wait';
  seconds: number;
}
export type Action = AimedAction | FieldAction | PressAction | WaitAction;

export interface PlannedPart extends FilmPart {
  actions: Action[];
}
export interface Plan {
  title: string;
  parts: PlannedPart[];
}

export interface FilmRequest {
  title?: unknown;
  steps?: unknown;
  url?: unknown;
  file?: unknown;
  also_ports?: unknown;
}

export interface FoundTarget {
  password: boolean;
  off: boolean;
  missing?: undefined;
}
export interface MissingTarget {
  missing: true;
  near: string[];
  off?: undefined;
}

export interface Computer {
  port: number;
  hold(): void;
  isListening(port: number): Promise<boolean>;
  openTunnel(port: number): Promise<() => unknown>;
  encode(folder: string, args: (folder: string) => string[], output: string): Promise<void>;
}
export interface Place {
  url: string;
  open: OpenedPage;
  close(): Promise<unknown>;
  isLocal?: boolean;
}

export interface Job {
  requireGoing(): void;
  stopped?: boolean;
  camera?: Camera;
  faults?: string[];
}
export interface FilmFailure extends Error {
  part?: number;
  action?: Action;
  picture?: string;
  faults?: string[];
}
