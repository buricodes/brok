import { z } from 'zod';
import { anything } from '../lib/read.ts';

const url = z.string();
const words = z.string().nullish();

export const wishSchema = z.object({
  url,
  path: words,
  sig: words,
  number: anything,
  parts: anything,
  find: anything,
});
export const signInSchema = z.object({
  url,
  title: z
    .string()
    .nullish()
    .transform(title => title ?? ''),
});
export const checkSchema = z.object({ url });
export const saveSchema = z.object({
  url,
  as: z.string().optional(),
  deck: anything,
  count: z.number().default(0),
});

export type Wish = z.output<typeof wishSchema>;
export type SaveOrder = z.output<typeof saveSchema>;
