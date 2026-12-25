import { z } from 'zod';

const runSchema = z.object({ costUsd: z.number(), ms: z.number() });
const tipBase = { id: z.string(), bot: z.string() };
const routineBase = { ...tipBase, name: z.string() };

const dailyTipSchema = z.object({
  ...routineBase,
  kind: z.literal('daily'),
  status: z.string(),
  when: z.string().optional(),
  quiet: z.number().optional(),
  of: z.number().optional(),
  less: z.number().optional(),
});
const longTipSchema = z.object({ ...tipBase, kind: z.literal('long'), status: z.string() });
const lightTipSchema = z.object({
  ...routineBase,
  kind: z.literal('light'),
  status: z.string(),
  share: z.number(),
  steps: z.number().optional(),
  fault: z.unknown().optional(),
  why: z.string().optional(),
  normal: runSchema.nullish(),
  normalSaid: z.string().nullish(),
  trial: runSchema
    .extend({ fetched: z.number().optional(), fresh: z.number().optional(), said: z.string().nullish() })
    .nullish(),
});

export const savingsSchema = z.object({
  parts: z.array(
    z.object({
      kind: z.enum(['routine', 'chats', 'routines', 'rest']),
      share: z.number(),
      bot: z.string().optional(),
      name: z.string().optional(),
    }),
  ),
  tips: z.array(z.discriminatedUnion('kind', [dailyTipSchema, longTipSchema, lightTipSchema])),
});
export type Savings = z.infer<typeof savingsSchema>;
export type SavingsPart = Savings['parts'][number];
export type DailyTip = z.infer<typeof dailyTipSchema>;
export type LongTip = z.infer<typeof longTipSchema>;
export type LightTip = z.infer<typeof lightTipSchema>;
