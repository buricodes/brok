import type { ZodType } from 'zod';

export function readInput<Input>(schema: ZodType<Input>, input: unknown): Input {
  const read = schema.safeParse(input);
  if (!read.success) throw new Error('Brok did not understand that request');
  return read.data;
}
