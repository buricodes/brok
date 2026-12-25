import { z } from 'zod';

const nodeSchema = z.object({
  id: z.string(),
  type: z.string(),
  name: z.string().catch(''),
  detail: z.string().nullish(),
  purpose: z.string().nullish(),
  main: z.boolean().optional(),
  quiet: z.boolean().optional(),
  color: z.string().optional(),
  shape: z.string().optional(),
  at: z.union([z.number(), z.string()]).nullish(),
});
export type BrainNode = z.infer<typeof nodeSchema>;

export const brainSchema = z.object({
  nodes: z.array(nodeSchema),
  links: z.array(
    z.object({
      source: z.string(),
      target: z.string(),
      kind: z.enum(['team', 'hub', 'leaf', 'cross', 'weave', 'own']),
    }),
  ),
});
export type BrainMap = z.infer<typeof brainSchema>;
export type LinkKind = BrainMap['links'][number]['kind'];

export const brainNewsSchema = z.object({
  now: z.number(),
  running: z.array(z.string()),
  ver: z.string(),
  events: z.array(z.object({ from: z.string(), to: z.string() })),
  steps: z.array(z.object({ botId: z.string(), name: z.string(), summary: z.string() })),
});
export type BrainNews = z.infer<typeof brainNewsSchema>;

export const forgottenSchema = z.object({ ok: z.literal(true) });
export const brainAnswerSchema = z.object({
  answer: z.string(),
  ids: z.array(z.string()).default([]),
});
