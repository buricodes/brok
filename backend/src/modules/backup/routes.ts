import path from 'node:path';
import * as Backup from './index.ts';
import * as Platform from '../../lib/platform.ts';
import { db } from '../../lib/store.ts';
import type { SavedBackup } from './types.ts';

interface Asked<Input> {
  input: Input;
}

const summaryOf = (backup: SavedBackup) => ({ name: path.basename(backup.file), bytes: backup.bytes });

export const open = {
  '/brok/backups': () => ({
    backups: Backup.list().map(({ path: _, ...backup }) => backup),
    last: db.lastAutoBackup || 0,
  }),
};

export const posts = {
  '/brok/backup/export': async ({ input }: Asked<{ pass?: string }>) => {
    const backup = await Backup.exportTo(input.pass);
    Platform.reveal(backup.file);
    return summaryOf(backup);
  },
  '/brok/backup/now': async () => summaryOf(await Backup.autoBackup()),
  '/brok/backup/restore-auto': ({ input }: Asked<{ name?: string }>) =>
    Backup.restore({ file: input.name, auto: true }),
  '/brok/backup/restore-file': async ({ input }: Asked<{ pass?: string }>) => {
    const file = await Platform.pickFile('Choose a Brok backup to restore');
    return file ? Backup.restore({ file, pass: input.pass }) : { cancelled: true };
  },
  '/brok/backup/import-memories': ({ input }: Asked<{ text?: string }>) =>
    Backup.importMemories(input.text, db.settings.mainAgentId!),
};
