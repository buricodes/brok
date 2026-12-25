import { z } from 'zod';

export const updateStateSchema = z.object({
  current: z.string(),
  latest: z.string().nullable(),
  available: z.boolean(),
  error: z.string().nullish(),
});
export type UpdateState = z.infer<typeof updateStateSchema>;
