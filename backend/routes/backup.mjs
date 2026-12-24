import path from 'node:path';
import * as Backup from '../backup.mjs';
import * as Platform from '../platform.mjs';
import { db } from '../store.mjs';

const summaryOf = backup => ({ name: path.basename(backup.file), bytes: backup.bytes });

export const open = {
  '/brok/backups': () => ({
    backups: Backup.list().map(({ path: _, ...backup }) => backup),
    last: db.lastAutoBackup || 0,
  }),
};

export const posts = {
  '/brok/backup/export': async ({ input }) => {
    const backup = await Backup.exportTo(input.pass);
    Platform.reveal(backup.file);
    return summaryOf(backup);
  },
  '/brok/backup/now': async () => summaryOf(await Backup.autoBackup()),
  '/brok/backup/restore-auto': ({ input }) => Backup.restore({ file: input.name, auto: true }),
  '/brok/backup/restore-file': async ({ input }) => {
    const file = await Platform.pickFile('Choose a Brok backup to restore');
    return file ? Backup.restore({ file, pass: input.pass }) : { cancelled: true };
  },
  '/brok/backup/import-memories': ({ input }) => Backup.importMemories(input.text, db.settings.mainAgentId),
};
