import { z } from 'zod';
import { botLookSchema } from './usage.ts';

const amountsSchema = z.object({ day: z.number(), month: z.number() });

export const botSettingsSchema = botLookSchema.extend({
  access: z.enum(['', 'ask', 'auto', 'full']),
  notify: z.enum(['all', 'important', 'mute']),
  again: z.enum(['once', 'daily', 'never']),
  films: z.enum(['auto', 'ask', 'never']),
  checks: z.enum(['auto', 'never']),
  posting: z.enum(['on', 'off']).nullable(),
  logins: z.enum(['shared', 'private']),
  reach: z.string(),
  paused: z.boolean(),
  cap: amountsSchema,
  spent: amountsSchema,
  blockedTools: z.array(z.string()),
});
export type BotSettings = z.infer<typeof botSettingsSchema>;

export const teamSchema = z.object({
  main: z.string(),
  pausedAll: z.boolean(),
  bots: z.array(botSettingsSchema),
});
export type Team = z.infer<typeof teamSchema>;

export const blockedSitesSchema = z.object({ sites: z.array(z.object({ host: z.string() })) });
