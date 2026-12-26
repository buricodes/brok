import { z } from 'zod';

const fileFactsSchema = z.object({
  path: z.string(),
  name: z.string(),
  size: z.number(),
  kind: z.enum(['table', 'pdf', 'page', 'archive', 'other']),
  count: z.number().nullable(),
});
export type FileFacts = z.infer<typeof fileFactsSchema>;
export type FileKind = FileFacts['kind'];
export const fileFactsAnswerSchema = z.object({ facts: fileFactsSchema.nullable() });

export const tableSchema = z.object({
  columns: z.array(z.string()),
  rows: z.array(z.array(z.string())),
  total: z.number().nullable(),
});
export type Table = z.infer<typeof tableSchema>;

const archiveEntrySchema = z.object({
  id: z.number(),
  path: z.string(),
  size: z.number(),
});
export type ArchiveEntry = z.infer<typeof archiveEntrySchema>;
export const archiveSchema = z.object({
  entries: z.array(archiveEntrySchema),
  total: z.number(),
  isLocked: z.boolean(),
});
export type Archive = z.infer<typeof archiveSchema>;

export const oneFileSchema = z.object({ place: z.string() });
export const saveFilesSchema = z.object({ places: z.array(z.string()).min(1).max(1000) });
export const saveEntriesSchema = z.object({
  place: z.string(),
  ids: z.array(z.number().int()).min(1).optional(),
});
export const savedFilesSchema = z.object({ saved: z.array(z.string()), missing: z.number() });
