import { z } from 'zod';

const appSchema = z.object({
  id: z.string(),
  kind: z.string(),
  name: z.string(),
  label: z.string(),
  full: z.string(),
  at: z.number(),
  bots: z.array(z.string()),
  state: z.enum(['in', 'out', 'new']),
  wait: z.boolean(),
  fault: z.string(),
});
export type App = z.infer<typeof appSchema>;

const offeredSchema = z.object({ id: z.string(), name: z.string(), words: z.string() });
export type OfferedApp = z.infer<typeof offeredSchema>;

export const appsSchema = z.object({
  apps: z.array(appSchema),
  catalog: z.array(offeredSchema),
  main: z.string(),
  faults: z.record(z.string(), z.string()),
});
export type Apps = z.infer<typeof appsSchema>;

export const reopenedSchema = z.object({ ok: z.boolean().optional() });

const ruleSchema = z.enum(['always', 'ask', 'never']);
export type Rule = z.infer<typeof ruleSchema>;

const toolSchema = z.object({
  id: z.string(),
  name: z.string(),
  about: z.string(),
  reads: z.boolean(),
  fresh: z.boolean(),
});
export type AppTool = z.infer<typeof toolSchema>;

export const appRulesSchema = z.object({
  bots: z.array(z.string()),
  full: z.array(z.string()),
  tools: z.array(toolSchema),
  rules: z.record(z.string(), z.record(z.string(), ruleSchema)),
});
export type AppRules = z.infer<typeof appRulesSchema>;
