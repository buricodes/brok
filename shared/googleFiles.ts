import { z } from 'zod';

export const fileKindSchema = z.enum(['sheet', 'doc', 'slides']);
export type FileKind = z.infer<typeof fileKindSchema>;

const fileModeSchema = z.enum(['ask', 'free', 'read']);
export type FileMode = z.infer<typeof fileModeSchema>;

const googleFileSchema = z.object({
  id: z.string(),
  kind: fileKindSchema,
  name: z.string(),
  account: z.string(),
  bots: z.array(z.string()),
  mode: fileModeSchema,
  made: z.string(),
  editedAt: z.number(),
  changedAt: z.number(),
  changedBy: z.string(),
  gone: z.boolean(),
});
export type GoogleFile = z.infer<typeof googleFileSchema>;

const googleAccountSchema = z.object({ email: z.string(), out: z.boolean() });
export type GoogleAccount = z.infer<typeof googleAccountSchema>;

export const googleFilesSchema = z.object({
  ready: z.boolean(),
  wait: z.boolean(),
  fault: z.string(),
  added: z.number(),
  accounts: z.array(googleAccountSchema),
  files: z.array(googleFileSchema),
});
export type GoogleFiles = z.infer<typeof googleFilesSchema>;
