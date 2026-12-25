import { z } from 'zod';

const limitSchema = z.object({ percent: z.number(), resetAt: z.number() });
const amountsSchema = z.record(z.string(), z.number());

export const weekSchema = z.object({
  weekly: limitSchema.nullable(),
  session: limitSchema.nullable(),
  start: z.number().optional(),
  stepMs: z.number().optional(),
  bots: z.record(z.string(), z.array(z.number())),
});
export type Week = z.infer<typeof weekSchema>;

export const botLookSchema = z.object({
  id: z.string(),
  name: z.string(),
  color: z.string(),
  shape: z.string(),
});
export type BotLook = z.infer<typeof botLookSchema>;

const dayOfWorkSchema = z.object({
  day: z.number(),
  bots: amountsSchema,
  botRuns: amountsSchema.optional(),
  sources: amountsSchema,
});
export type DayOfWork = z.infer<typeof dayOfWorkSchema>;

export const workSchema = z.object({
  days: z.array(dayOfWorkSchema),
  bots: z.array(botLookSchema),
  main: z.string(),
});
export type Work = z.infer<typeof workSchema>;

const billSchema = z.object({ id: z.string(), usd: z.number(), bots: z.array(z.string()) });
export type Bill = z.infer<typeof billSchema>;
export const paidSchema = z.object({ paid: z.array(billSchema), spike: z.boolean() });
export type Paid = z.infer<typeof paidSchema>;

export const limitsSchema = z.object({
  caps: z.object({
    day: z.number(),
    month: z.number(),
    spent: z.object({ day: z.number(), month: z.number() }),
  }),
});
