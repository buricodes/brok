import { z } from 'zod';
import { postJson } from '@/lib/home.ts';

const failure = z.object({ error: z.string().min(1) });

export async function askApp<Answer>(name: string, body: object, schema: z.ZodType<Answer>) {
  const answer: unknown = await (await postJson(`/brok/app/${name}`, body)).json();
  const failed = failure.safeParse(answer);
  if (failed.success) throw new Error(failed.data.error);
  return schema.parse(answer);
}
