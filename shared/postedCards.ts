import { z } from 'zod';

export type PartKind = 'place' | 'words' | 'sum' | 'other';
export interface TeamPart {
  bot: string;
  kind: PartKind;
  job: string;
  doing: string;
  isWorking: boolean;
  isDone: boolean;
  title?: string;
  picture?: string;
  words?: string;
  people?: string[];
  amount?: number;
}
export interface TeamWork {
  title: string;
  parts: TeamPart[];
  limit?: number;
  currency?: string;
  button?: { label: string; words: string };
  isAsked?: boolean;
}

export interface SpaceFile {
  file: string;
  name: string;
  isFilm: boolean;
  size: number;
  madeAt: number;
}
export interface SpaceAsk {
  free: number;
  files: SpaceFile[];
  moved?: { files: string[]; size: number };
}

export const LONGEST_NEWS = 4;
export interface NewsItem {
  headline: string;
  more: string[];
}
export interface Learnt {
  at: number;
  words: string;
}
export interface NewsNote {
  items: NewsItem[];
  level: number;
  learnt: Learnt[];
  isSettled?: boolean;
}

const cardSchema = z.object({ agentId: z.string(), id: z.string() });
export const teamAskSchema = cardSchema;
export const spaceClearSchema = cardSchema.extend({ count: z.number().int().min(1) });
export const newsLengthSchema = cardSchema.extend({
  level: z.number().int().min(0).max(LONGEST_NEWS).nullable(),
});
