import { z } from 'zod';

export const levelSchema = z.enum(['free', 'ask', 'never']);
export type RuleLevel = z.infer<typeof levelSchema>;

const ruleSchema = z.object({
  id: z.string(),
  bots: z.array(z.string()),
  every: z.boolean(),
  does: z.string(),
  level: levelSchema,
  from: z.string(),
  words: z.string(),
  at: z.number(),
  uses: z.number(),
  lastAt: z.number(),
});
export type Rule = z.infer<typeof ruleSchema>;

export const rulesSchema = z.object({ rules: z.array(ruleSchema) });
export type Rules = z.infer<typeof rulesSchema>;
export const addedRuleSchema = rulesSchema.extend({ id: z.string() });
