import { z } from 'zod';

export const conditionSchema = z.object({
  from: z.array(z.string()).optional(),
  known: z.boolean().optional(),
  file: z.boolean().optional(),
  about: z.array(z.string()).optional(),
});

const runSchema = z.object({
  s: z.string(),
  at: z.number(),
  end: z.number(),
  why: z.string(),
  c: z.boolean(),
});

const holdSchema = z.object({
  kind: z.string(),
  what: z.string().nullish(),
  site: z.string().nullish(),
  url: z.string().nullish(),
  app: z.string().nullish(),
  mail: z.string().nullish(),
  tries: z.array(z.number()),
  since: z.number(),
  next: z.number().nullish(),
  skip: z.boolean(),
  missed: z.number().nullish(),
  ahead: z.array(z.number()),
});

export const routineSchema = z.object({
  automationId: z.string(),
  agentId: z.string(),
  name: z.string().catch(''),
  triggerDescription: z.string().nullish(),
  enabled: z.boolean().nullish(),
  look: z.object({
    runs: z.array(runSchema),
    when: conditionSchema.nullable(),
    only: z.string(),
    passed: z.number(),
    on: z.enum(['', 'email', 'link']),
    inbox: z.string(),
    next: z.number(),
    calls: z.array(z.object({ at: z.number(), text: z.string() })),
    hold: holdSchema.nullable(),
  }),
});

export const overviewSchema = z.object({ routines: z.array(routineSchema) });

export const triedEmailsSchema = z.object({
  accounts: z.array(z.string()),
  knows: z.boolean(),
  list: z.array(
    z.object({
      id: z.coerce.string(),
      from: z.string().nullish(),
      subject: z.string().nullish(),
      at: z.number().nullish(),
      file: z.boolean(),
      hit: z.boolean(),
    }),
  ),
});

export const readWordsSchema = z.object({
  when: conditionSchema.nullable(),
  does: z.string(),
  bot: z.string(),
});

export const madeRoutineSchema = z.object({ id: z.string() });

export type Condition = z.infer<typeof conditionSchema>;
export type RoutineRun = z.infer<typeof runSchema>;
export type RoutineHold = z.infer<typeof holdSchema>;
export type Routine = z.infer<typeof routineSchema>;
export type TriedEmail = z.infer<typeof triedEmailsSchema>['list'][number];
