import { z } from 'zod';

export const failureSchema = z.looseObject({ error: z.string().min(1) });
export type Failure = z.infer<typeof failureSchema>;
