import { z } from 'zod';

const jobSchema = z.object({
  state: z.enum(['run', 'you', 'error']),
  at: z.number(),
  warn: z.string(),
  error: z.string(),
  done: z.number(),
  total: z.number(),
  extra: z.object({ help: z.array(z.string()).nullish() }).nullish(),
  ask: z.object({ btn: z.string().optional(), key: z.string(), text: z.string() }).nullish(),
});

const itemSchema = z.object({
  ready: z.boolean(),
  any: z.boolean(),
  how: z.string(),
  auto: z.array(z.string()),
  hand: z.array(z.string()),
  cmd: z.string(),
  note: z.string(),
  none: z.string(),
  cannot: z.boolean(),
  key: z.string(),
  address: z.boolean(),
  job: jobSchema.nullable(),
  after: z.string(),
});

const folderSchema = z.object({
  name: z.string(),
  where: z.string(),
  count: z.number().nullish(),
  missing: z.boolean().optional(),
});

export const welcomeSchema = z.object({
  fresh: z.boolean(),
  welcomed: z.boolean(),
  mac: z.boolean(),
  here: z.string(),
  brain: z.string(),
  items: z.object({
    brain: itemSchema,
    docker: itemSchema.optional(),
    voice: itemSchema.optional(),
    mac: itemSchema.optional(),
    notes: itemSchema.optional(),
    email: itemSchema.optional(),
  }),
  about: z.object({
    folder: folderSchema.nullish(),
    vaults: z.array(z.object({ path: z.string(), name: z.string(), where: z.string() })),
    met: z.boolean(),
  }),
  local: z.union([z.number(), z.literal('')]).nullish(),
  mem: z.number(),
  providers: z.array(z.object({ id: z.string(), name: z.string() })),
});

export const notchPlaceSchema = z.object({
  shown: z.boolean(),
  x: z.number().optional(),
  y: z.number().optional(),
});

export type Welcome = z.infer<typeof welcomeSchema>;
export type SetupItem = z.infer<typeof itemSchema>;
export type SetupJob = z.infer<typeof jobSchema>;
export type ItemId = keyof Welcome['items'];
