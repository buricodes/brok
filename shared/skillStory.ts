import { z } from 'zod';

const skillVersionSchema = z.object({ key: z.number(), at: z.number(), body: z.string() });
export type SkillVersion = z.infer<typeof skillVersionSchema>;

export const skillStorySchema = z.object({
  id: z.string(),
  name: z.string(),
  versions: z.array(skillVersionSchema).min(1),
});
export type SkillStory = z.infer<typeof skillStorySchema>;

export const skillUsedSchema = z.object({ undo: z.number() });
