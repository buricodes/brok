import { z } from 'zod';

const conditionSchema = z.object({
  is: z.string(),
  value: z.union([z.string(), z.number()]).nullish(),
  say: z.string().optional(),
});

export const watchSchema = z.object({
  id: z.string(),
  agentId: z.string(),
  name: z.string(),
  kind: z.string(),
  url: z.string(),
  app: z.string(),
  where: z.string().nullish(),
  every: z.number(),
  often: z.string(),
  on: z.boolean(),
  cond: conditionSchema,
  conds: z.array(conditionSchema),
  then: z.string(),
  sees: z.string(),
  busy: z.boolean(),
  fault: z.object({ kind: z.string(), text: z.string() }).nullable(),
  lastAt: z.number(),
  last: z.number(),
  marks: z.array(z.number()),
  today: z.number(),
  events: z.array(z.object({ at: z.number(), line: z.string().nullish(), told: z.unknown().optional() })),
  createdAt: z.number(),
});

export const watchesSchema = z.object({ list: z.array(watchSchema) });

const partSchema = z.object({
  path: z.string(),
  text: z.string(),
  x: z.number().optional(),
  y: z.number().optional(),
  w: z.number().optional(),
  h: z.number().optional(),
});

export const watchDraftSchema = z.object({
  id: z.string(),
  status: z.string(),
  kind: z.string(),
  agentId: z.string(),
  name: z.string(),
  url: z.string().nullish(),
  where: z.string().nullish(),
  picture: z.number().nullish(),
  part: z.string(),
  text: z.string(),
  then: z.string(),
  fault: z.string(),
  parts: z.array(partSchema),
  cond: conditionSchema,
  conds: z.array(conditionSchema),
  every: z.number(),
  often: z.array(z.object({ m: z.number(), say: z.string() })),
  watchId: z.string(),
  count: z.number().nullable(),
});

export const watchSignInSchema = z.object({ page: z.string().optional() });

export type Watch = z.infer<typeof watchSchema>;
export type WatchCondition = z.infer<typeof conditionSchema>;
export type WatchDraft = z.infer<typeof watchDraftSchema>;
export type PagePart = z.infer<typeof partSchema>;

export interface WatchNews {
  id: string;
  name: string;
  where: string;
  url?: string | null;
  from: string;
  to: string;
  gone: string[];
  added: string[];
  at: number;
  idle: string;
}
