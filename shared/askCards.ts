import { z } from 'zod';
import { fileKindSchema } from './googleFiles.ts';

const words = z.string().catch('');
const flag = z.boolean().catch(false);
const ids = z.array(z.string()).catch([]);

const askedAppSchema = z.object({ id: z.string(), name: words, has: flag });
export type AskedApp = z.infer<typeof askedAppSchema>;

export const appAskSchema = z.object({
  status: z.enum(['choose', 'ask', 'wait', 'in', 'no', 'gone']),
  app: askedAppSchema.nullish(),
  why: words,
  question: words,
  options: z.array(askedAppSchema).catch([]),
  bots: ids,
  picked: flag,
  fault: words,
});
export type AppAsk = z.infer<typeof appAskSchema>;

const savedLoginSchema = z.object({
  id: z.string(),
  user: words,
  used: z.number().catch(0),
  at: z.number().catch(0),
});
export type SavedLogin = z.infer<typeof savedLoginSchema>;

export const loginAskSchema = z.object({
  status: z.enum(['ask', 'typing', 'in', 'code', 'no', 'gone']),
  site: words,
  host: words,
  name: words,
  user: words,
  why: words,
  options: z.array(savedLoginSchema).catch([]),
  pick: words,
  shot: words,
  fault: words,
  auto: flag,
  always: flag,
});
export type LoginAsk = z.infer<typeof loginAskSchema>;

const cellSchema = z.object({ v: words, was: words, chg: flag });
const sheetPartSchema = z.object({
  tab: words,
  cols: ids,
  rows: z.array(z.object({ n: z.number(), head: flag, cells: z.array(cellSchema) })),
});
export type SheetPart = z.infer<typeof sheetPartSchema>;

const textPieceSchema = z.object({ t: z.string().optional(), was: words, now: words });
const textSpotSchema = z.object({ segs: z.array(textPieceSchema), end: flag });
export type TextSpot = z.infer<typeof textSpotSchema>;

export const fileChangeSchema = z.object({
  status: z.enum(['ask', 'saving', 'done', 'no', 'gone', 'undone', 'unsure']),
  file: words,
  kind: fileKindSchema,
  name: words,
  why: words,
  count: z.number().catch(0),
  more: z.number().catch(0),
  grids: z.array(sheetPartSchema).optional(),
  spots: z.array(textSpotSchema).optional(),
  reach: z.array(z.object({ at: words, v: words })).catch([]),
  risky: z.boolean().default(false).catch(true),
  always: flag,
  undo: flag,
  fault: words,
});
export type FileChange = z.infer<typeof fileChangeSchema>;

export const trickSchema = z.object({
  status: z.enum(['ask', 'blocked', 'ok']),
  kind: words,
  host: words,
  from: words,
  before: words,
  hit: words,
  after: words,
  cut: flag,
});
export type Trick = z.infer<typeof trickSchema>;
