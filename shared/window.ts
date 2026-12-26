import { z } from 'zod';
import { arrangementSchema } from './arrangement.ts';
import type { ChatRow } from './chat.ts';
import { liveMeetingSchema } from './meetings.ts';
import { brainSchema } from './models.ts';
import { updateProgressSchema } from './update.ts';

export const botSchema = z.object({
  id: z.string(),
  name: z.string(),
  purpose: z.string(),
  description: z.string(),
  color: z.string(),
  shape: z.string(),
  avatarUrl: z.string(),
  room: z.boolean(),
  members: z.array(z.string()),
  hidden: z.boolean(),
  paused: z.unknown().optional(),
  films: z.string(),
  xOn: z.boolean().nullish(),
  xMe: z.string(),
  xLong: z.boolean(),
  last: z.number().nullish(),
});
export type Bot = z.infer<typeof botSchema>;

const handOffSchema = z.looseObject({ requestId: z.string(), instruction: z.string().nullish() });
export type HandOff = z.infer<typeof handOffSchema>;

export const windowStateSchema = z.object({
  main: z.string(),
  agents: z.array(botSchema),
  arrangement: arrangementSchema,
  live: z.array(z.string()),
  handoffs: z.record(z.string(), handOffSchema),
  needs: z.number(),
  unread: z.number(),
  name: z.string(),
});
export type WindowState = z.infer<typeof windowStateSchema>;

const chatRowSchema = z.custom<ChatRow>(row => !!row && typeof row === 'object' && 'b' in row);
export const chatRowsSchema = z.object({ rows: z.array(chatRowSchema), more: z.boolean() });

export const botModelSchema = z.object({
  brain: brainSchema,
  quick: z.string().nullish(),
  names: z.record(z.string(), z.string()),
});
export type BotModel = z.infer<typeof botModelSchema>;

export const statusSchema = z.looseObject({
  setupDone: z.boolean().optional(),
  needsSetup: z.boolean().optional(),
});
export const accountSchema = z.looseObject({ name: z.string().nullish(), percent: z.number().nullish() });
export const setUpLeftSchema = z.object({ left: z.array(z.string()).default([]) });
export const newsOfUpdateSchema = z.looseObject({
  current: z.string().nullish(),
  latest: z.string().nullish(),
  available: z.boolean().nullish(),
  progress: updateProgressSchema.nullish(),
  updatedAt: z.number().nullish(),
  notes: z.string().nullish(),
  url: z.string().nullish(),
  canInstall: z.unknown().optional(),
});
export type NewsOfUpdate = z.infer<typeof newsOfUpdateSchema>;

const wordsSchema = z.string();
export const eventSchemas = {
  rows: z.object({ agentId: wordsSchema, rows: z.array(chatRowSchema) }),
  live: z.object({ agentId: wordsSchema, running: z.boolean(), handoff: handOffSchema.nullish() }),
  state: z.object({ agentId: wordsSchema.nullish(), families: z.array(wordsSchema) }),
  ping: z.object({ needs: z.number(), unread: z.number() }),
  meeting: liveMeetingSchema.nullable(),
};
