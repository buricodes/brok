import { z } from 'zod';

export const botMadeSchema = z.object({ agent: z.object({ id: z.string() }) });
