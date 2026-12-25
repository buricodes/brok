import { z } from 'zod';

const wordsSchema = z
  .string()
  .nullish()
  .transform(words => words ?? '');

export const inboxItemSchema = z.object({
  id: z.string(),
  at: z.number(),
  botId: wordsSchema,
  botName: wordsSchema,
  section: z.string(),
  title: wordsSchema,
  message: wordsSchema,
  level: wordsSchema,
  count: z.number().optional(),
  read: z.boolean().optional(),
  feed: z.boolean().optional(),
  recoveredAt: z.number().nullish(),
  verdict: z.string().optional(),
});
export type InboxItem = z.infer<typeof inboxItemSchema>;

export const waitingSchema = z.object({
  id: z.string(),
  kind: z.string(),
  botId: wordsSchema,
  botName: wordsSchema,
  summary: wordsSchema,
  requestId: wordsSchema,
  ts: z.number(),
});
export type Waiting = z.infer<typeof waitingSchema>;

export const inboxSchema = z.object({ items: z.array(inboxItemSchema), needs: z.array(waitingSchema) });
export type Inbox = z.infer<typeof inboxSchema>;

export const briefSchema = z.looseObject({ id: z.string().nullish() });

export const inboxBotsSchema = z.object({
  main: wordsSchema,
  bots: z.array(z.object({ id: z.string(), name: z.string(), color: z.string(), shape: z.string() })),
});
export type InboxBots = z.infer<typeof inboxBotsSchema>;
