import { z } from 'zod';

const backupSchema = z.object({
  name: z.string(),
  auto: z.boolean(),
  at: z.number(),
  bytes: z.number(),
});
export type Backup = z.infer<typeof backupSchema>;

export const backupsSchema = z.object({ backups: z.array(backupSchema) });
export const savedBackupSchema = z.object({ bytes: z.number() });
export const restoredSchema = z.object({ cancelled: z.boolean().optional() });
export const importedSchema = z.object({ added: z.number(), skipped: z.number() });
