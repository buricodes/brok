import { z } from 'zod';

export const readyBotSchema = z.object({
  id: z.string(),
  name: z.string(),
  shape: z.string(),
  color: z.string(),
  kind: z.string(),
  purpose: z.string(),
  what: z.string(),
  first: z.string(),
  apps: z.array(z.object({ icon: z.string(), name: z.string() })),
  routines: z.number(),
  have: z.string(),
});
export const readyBotsSchema = z.object({ list: z.array(readyBotSchema) });
export type ReadyBot = z.infer<typeof readyBotSchema>;
export type ReadyBots = z.infer<typeof readyBotsSchema>;

const privateThingSchema = z.object({
  id: z.string(),
  kind: z.string(),
  where: z.string(),
  more: z.number(),
  before: z.string(),
  hit: z.string(),
  after: z.string(),
});
export type PrivateThing = z.infer<typeof privateThingSchema>;

export const sharedPartsSchema = z.object({
  skills: z.array(z.string()),
  routines: z.array(z.string()),
  extras: z.number(),
  checked: z.boolean(),
  found: z.array(privateThingSchema),
});
export type SharedParts = z.infer<typeof sharedPartsSchema>;

const botFileSchema = z.object({
  name: z.string(),
  purpose: z.string(),
  instructions: z.string(),
  shape: z.string(),
  color: z.string(),
  skills: z.array(z.object({ name: z.string(), description: z.string(), content: z.string() })),
  routines: z.array(z.object({ name: z.string(), prompt: z.string() })),
});
export type BotFile = z.infer<typeof botFileSchema>;

export const packedBotSchema = z.object({ file: botFileSchema });
export const savedBotSchema = z.object({ path: z.string(), name: z.string() });
export type SavedBot = z.infer<typeof savedBotSchema>;

export const openedBotSchema = z.object({
  key: z.string(),
  as: z.string(),
  bot: botFileSchema.extend({ odd: z.array(z.object({ where: z.string(), hit: z.string() })) }),
});
export type OpenedBot = z.infer<typeof openedBotSchema>;
