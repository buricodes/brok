import { z } from 'zod';

export const computerViewSchema = z.object({ vncUrl: z.string().optional() });

export const freshStepSchema = z.enum(['close', 'clear', 'new', 'done']);
export type FreshStep = z.infer<typeof freshStepSchema>;

export const freshPlanSchema = z.object({
  can: z.boolean(),
  why: z.string().optional(),
  on: z.boolean().optional(),
  shared: z.boolean().optional(),
  step: z.union([freshStepSchema, z.literal('')]).optional(),
});
export type FreshPlan = z.infer<typeof freshPlanSchema>;
