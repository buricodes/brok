import { keptStates } from '../shared/keptStates.ts';
import type { TimeName } from './postTimes.ts';

export interface PostState {
  rev: number;
  typed: Record<string, string>;
  playing: string;
  choosingFor: string;
  isLater: boolean;
  time: TimeName | '';
  ownTime: string;
  isPastFault: boolean;
  isNotNow: boolean;
  isShortening: boolean;
}

export interface ListState {
  open: string;
  closing: string;
}

export const postStateOf = keptStates<PostState>({
  rev: 0,
  typed: {},
  playing: '',
  choosingFor: '',
  isLater: false,
  time: '',
  ownTime: '',
  isPastFault: false,
  isNotNow: false,
  isShortening: false,
});

export const listStateOf = keptStates<ListState>({ open: '', closing: '' });
