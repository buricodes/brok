import { z } from 'zod';

export const anything = z.unknown().optional();
export const asText = anything.transform(value => String(value || ''));
export const maybeNumber = z
  .number()
  .nullish()
  .transform(value => value ?? undefined);

export function readAs<Schema extends z.ZodType>(schema: Schema, given: unknown): z.output<Schema> {
  const read = schema.safeParse(given);
  if (read.success) return read.data;
  const places = read.error.issues.map(issue => issue.path.join('.') || 'the question').join(', ');
  throw new Error(`Something is wrong with ${places}.`);
}
