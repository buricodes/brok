import { z } from 'zod';

const helperSchema = z.object({
  id: z.string(),
  name: z.string(),
  shape: z.string(),
  color: z.string(),
  purpose: z.string(),
  what: z.string(),
  first: z.string(),
});

const foundHelperSchema = helperSchema.extend({ mail: z.boolean(), agentId: z.string() });
export const suggestedBotSchema = helperSchema.extend({
  apps: z.array(z.object({ icon: z.string(), name: z.string() })),
  mail: z.boolean(),
  made: z.boolean(),
  because: z.string(),
  agentId: z.string(),
});
export const suggestedBotsSchema = z.object({
  bots: z.array(suggestedBotSchema),
  ask: z.string().nullish(),
});
export const topicsSchema = z.array(
  helperSchema
    .pick({ id: true, name: true, shape: true, color: true })
    .extend({ topic: z.string().nullish(), words: z.string() }),
);
export const keptBotsSchema = z.object({ added: z.array(z.object({ id: z.string(), agentId: z.string() })) });
export const firstJobsSchema = z.object({
  bots: z.array(
    z.object({
      id: z.string(),
      agentId: z.string(),
      name: z.string(),
      phase: z.string(),
      step: z.string(),
    }),
  ),
});
const helperIdeaSchema = helperSchema.extend({ title: z.string(), text: z.string() });

export const foundHelpersSchema = z.object({
  bots: z.array(foundHelperSchema),
  ask: z.string().nullish(),
});
export const helperIdeasSchema = z.object({ off: z.boolean().optional(), list: z.array(helperIdeaSchema) });
export const addedBotSchema = z.object({ id: z.string() });

export type Helper = z.infer<typeof helperSchema>;
export type SuggestedBot = z.infer<typeof suggestedBotSchema>;
export type Topic = z.infer<typeof topicsSchema>[number];
export type FirstJob = z.infer<typeof firstJobsSchema>['bots'][number];
export type FoundHelpers = z.infer<typeof foundHelpersSchema>;
export type HelperIdeas = z.infer<typeof helperIdeasSchema>;
