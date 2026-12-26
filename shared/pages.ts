import { z } from 'zod';
import { deckLookSchema, slideSchema } from './decks.ts';

const versionSchema = z.object({ v: z.number(), at: z.number(), what: z.string() });

export const pageSchema = z.object({
  id: z.string(),
  agentId: z.string(),
  title: z.string(),
  v: z.number(),
  at: z.number(),
  look: z.number(),
  sources: z.array(z.string()),
  every: z.number(),
  isLight: z.boolean().optional(),
  versions: z.array(versionSchema),
  deck: deckLookSchema.optional(),
  first: slideSchema.nullish(),
});
export type Page = z.infer<typeof pageSchema>;

export const pagesSchema = z.object({ list: z.array(pageSchema) });
export type Pages = z.infer<typeof pagesSchema>;

const readingSchema = z.object({
  value: z.unknown().optional(),
  at: z.number(),
  error: z.string().optional(),
});
export const pageDataSchema = z.object({ data: z.record(z.string(), readingSchema) });
export type PageData = z.infer<typeof pageDataSchema>['data'];

export const pageLinkSchema = z.object({ known: z.boolean(), host: z.string() });
export const pageExportSchema = z.object({ said: z.string(), path: z.string() });
export type PageExport = z.infer<typeof pageExportSchema>;

export interface PageNews extends Pick<Page, 'id' | 'title' | 'v' | 'at' | 'look' | 'deck' | 'first'> {
  what: string;
  slides?: number;
}
