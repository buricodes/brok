import { z } from 'zod';

const loginSchema = z.object({
  id: z.string(),
  site: z.string(),
  name: z.string(),
  user: z.string(),
  bots: z.array(z.string()),
  ask: z.boolean(),
});
export type Login = z.infer<typeof loginSchema>;

export const loginsSchema = z.object({ logins: z.array(loginSchema) });
export type Logins = z.infer<typeof loginsSchema>;
