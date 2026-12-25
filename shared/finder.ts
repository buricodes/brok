import { z } from 'zod';

const saidSchema = z.object({
  agentId: z.string(),
  entryId: z.string(),
  snippet: z.string(),
  timestampMs: z.coerce.number(),
});
export type Said = z.infer<typeof saidSchema>;

export const searchAnswerSchema = z.object({ messageMatches: z.array(saidSchema).default([]) });
