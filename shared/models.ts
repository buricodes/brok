import { z } from 'zod';
import { botLookSchema } from './usage.ts';

const placeSchema = z.enum(['plan', 'key', 'local', 'server']);
export type ModelPlace = z.infer<typeof placeSchema>;

export const brainSchema = z.object({
  via: placeSchema,
  model: z.string(),
  provider: z.string(),
  name: z.string(),
  where: z.string(),
});
export type Brain = z.infer<typeof brainSchema>;
export type BrainWish = Pick<Brain, 'via' | 'model'> & { provider?: string };

const openModelSchema = z.object({
  id: z.string(),
  gb: z.number(),
  need: z.number(),
  note: z.string(),
  ready: z.boolean(),
  tools: z.boolean(),
  wants: z.string().optional(),
  source: z.string().optional(),
});
export type OpenModel = z.infer<typeof openModelSchema>;

const downloadSchema = z.object({
  id: z.string(),
  done: z.number(),
  total: z.number(),
  speed: z.number(),
  error: z.string(),
});
export type Download = z.infer<typeof downloadSchema>;

const ollamaSchema = z.object({
  running: z.boolean(),
  version: z.string(),
  memGB: z.number(),
  models: z.array(openModelSchema),
  pull: downloadSchema.nullable(),
});
export type Ollama = z.infer<typeof ollamaSchema>;

export const planOutSchema = z.object({ how: z.enum(['wait', 'key', 'local']), model: z.string() });
export type PlanOut = z.infer<typeof planOutSchema>;

const botModelSchema = botLookSchema.extend({
  purpose: z.string(),
  main: z.boolean(),
  brain: brainSchema,
});
export type BotModel = z.infer<typeof botModelSchema>;

export const modelsSchema = z.object({
  ollama: ollamaSchema,
  found: z.array(openModelSchema),
  claude: z.boolean(),
  mode: z.string(),
  bots: z.array(botModelSchema),
  defaultModel: z.string(),
  routines: brainSchema.nullable(),
  planOut: planOutSchema,
  server: z.object({ url: z.string(), models: z.array(z.string()) }),
  keys: z.array(z.object({ id: z.string(), name: z.string() })),
  names: z.record(z.string(), z.string()),
});
export type Models = z.infer<typeof modelsSchema>;

export const chosenBrainSchema = z.object({ brain: brainSchema });
export const chosenRoutinesSchema = z.object({ routines: brainSchema.nullable() });
export const keyModelsSchema = z.object({ models: z.array(z.string()) });
