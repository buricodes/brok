import { z } from 'zod';

export const botSkillSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  path: z.string(),
  earlier: z.number(),
});
export const botSkillsSchema = z.object({ skills: z.array(botSkillSchema) });
export type BotSkill = z.infer<typeof botSkillSchema>;

const keptSchema = z.object({ id: z.string(), title: z.string(), at: z.number(), missing: z.boolean() });
export const backgroundItemSchema = z.discriminatedUnion('kind', [
  keptSchema.extend({ kind: z.literal('text'), text: z.string() }),
  keptSchema.extend({ kind: z.literal('link'), url: z.string() }),
  keptSchema.extend({ kind: z.literal('file'), path: z.string() }),
]);
export const backgroundSchema = z.object({ items: z.array(backgroundItemSchema) });
export type BackgroundItem = z.infer<typeof backgroundItemSchema>;

export const botFileSchema = z.object({
  path: z.string(),
  name: z.string(),
  size: z.number(),
  at: z.number(),
  image: z.boolean(),
});
export const botFilesSchema = z.object({ files: z.array(botFileSchema) });
export type BotFileInfo = z.infer<typeof botFileSchema>;
