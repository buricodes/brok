import { z } from 'zod';

const jobSchema = z.enum(['thinking', 'voice', 'pictures', 'video']);
export type KeyJob = z.infer<typeof jobSchema>;

const serviceSchema = z.object({
  id: z.string(),
  name: z.string(),
  url: z.string(),
  last4: z.string(),
  does: z.array(jobSchema),
  uses: z.array(jobSchema),
});
export type KeyService = z.infer<typeof serviceSchema>;

export const keysSchema = z.object({ keys: z.array(serviceSchema) });
export const addedKeySchema = z.object({ id: z.string() });

const mediaProviderSchema = z.object({
  id: z.string(),
  imageModel: z.string(),
  videoModel: z.string(),
});
export const mediaSchema = z.object({ providers: z.array(mediaProviderSchema) });
