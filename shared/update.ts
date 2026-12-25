import { z } from 'zod';

export const updateProgressSchema = z.object({
  phase: z.enum(['download', 'check', 'wait', 'restart', 'failed']),
  percent: z.number().nullable(),
  secondsLeft: z.number().nullable(),
  isOffline: z.boolean(),
  waitingFor: z.array(z.string()),
  trouble: z.enum(['stopped', 'stranger', 'space']).nullable(),
});
export type UpdateProgress = z.infer<typeof updateProgressSchema>;

export const updateStateSchema = z.object({
  current: z.string(),
  latest: z.string().nullable(),
  available: z.boolean(),
  error: z.string().nullish(),
});
export type UpdateState = z.infer<typeof updateStateSchema>;
