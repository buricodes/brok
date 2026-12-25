import { z } from 'zod';

const accountSchema = z.object({
  id: z.string(),
  kind: z.enum(['default', 'legacy', 'brok', 'key']),
  current: z.boolean(),
  label: z.string().nullable(),
  last4: z.string().optional(),
  limit: z.unknown().optional(),
  status: z.object({
    loggedIn: z.boolean(),
    email: z.string().nullish(),
    org: z.string().nullish(),
    plan: z.string().nullish(),
  }),
});
export type Account = z.infer<typeof accountSchema>;

export const accountsSchema = z.object({
  accounts: z.array(accountSchema),
  signingIn: z.array(z.string()),
});
export type Accounts = z.infer<typeof accountsSchema>;

const planMeterSchema = z.object({ label: z.string(), percent: z.number() });
export type PlanMeter = z.infer<typeof planMeterSchema>;
export const planMetersSchema = z.record(z.string(), z.array(planMeterSchema).nullable());

export const addedAccountSchema = z.object({ id: z.string() });
