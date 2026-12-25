import { z } from 'zod';

const serverSchema = z.object({
  name: z.string(),
  target: z.string(),
  bots: z.array(z.string()),
  enabled: z.boolean(),
});
export type OwnServer = z.infer<typeof serverSchema>;

const namedSchema = z.object({ id: z.string(), name: z.string() });
export type NamedBot = z.infer<typeof namedSchema>;

export const pluginsSchema = z.object({
  servers: z.array(serverSchema),
  keys: z.object({ team: z.boolean(), bots: z.array(z.string()), port: z.number() }),
  bots: z.array(namedSchema),
  cli: z.string(),
  mcp: z.string(),
  onPath: z.boolean(),
});
export type Plugins = z.infer<typeof pluginsSchema>;

export const addedServerSchema = z.union([
  z.object({ needs: z.array(z.string()), name: z.string() }),
  z.object({ added: z.array(z.string()) }),
]);
export type AddedServer = z.infer<typeof addedServerSchema>;

export const newKeySchema = z.object({ key: z.string() });

export const teamPlanSchema = z.object({
  name: z.string(),
  tagline: z.string(),
  bots: z.array(z.object({ name: z.string(), purpose: z.string(), skip: z.string(), renamed: z.string() })),
  rooms: z.array(z.object({ name: z.string().nullish() })),
  routines: z.array(z.object({ name: z.string().nullish() })),
});
export type TeamPlan = z.infer<typeof teamPlanSchema>;

export const addedTeamSchema = z.object({ team: z.string(), bots: z.array(z.string()) });
export const savedTeamSchema = z.object({ file: z.string() });
