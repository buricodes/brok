import { z } from 'zod';

export const libraryKindSchema = z.enum(['picture', 'video', 'table', 'doc', 'page']);

export const libraryItemSchema = z.object({
  id: z.string(),
  file: z.string().optional(),
  page: z.string().optional(),
  kind: libraryKindSchema,
  title: z.string(),
  name: z.string(),
  bot: z.string(),
  from: z.string(),
  at: z.number(),
  v: z.number(),
  size: z.number(),
  len: z.number(),
  dir: z.string().optional(),
  aside: z.boolean().optional(),
  g: z
    .object({
      feel: z.string().optional(),
      topic: z.string().optional(),
      person: z.string().optional(),
    })
    .optional(),
});

export const librarySchema = z.object({ items: z.array(libraryItemSchema), pins: z.array(z.string()) });
export const libraryPinsSchema = librarySchema.pick({ pins: true });
export const libraryFoundSchema = z.object({ ids: z.array(z.string()) });

export type LibraryItem = z.infer<typeof libraryItemSchema>;
export type LibraryKind = z.infer<typeof libraryKindSchema>;
export type Library = z.infer<typeof librarySchema>;
