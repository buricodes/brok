import { useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query';
import { backupsSchema, importedSchema, restoredSchema, savedBackupSchema } from '@shared/backup.ts';
import { getFromBrok, postToBrok } from '@/lib/api.ts';
import { sizeInWords } from './backupWords.ts';

const BACKUPS = ['backups'];
const JOB = 'backup-job';
const RESTORED = 'Restored. Brok is opening again.';

export type BackupJob = 'save' | 'restore-day' | 'export' | 'restore-file' | 'import';
export type Say = (message: string) => void;

export const useEarlierDays = () =>
  useQuery({
    queryKey: BACKUPS,
    queryFn: () => getFromBrok('/brok/backups', backupsSchema),
    select: ({ backups }) => backups.filter(backup => backup.auto),
  }).data ?? [];

export const useRunningJob = () =>
  useMutationState({
    filters: { mutationKey: [JOB], status: 'pending' },
    select: ({ options }) => options.mutationKey?.[1] as BackupJob,
  })[0];

function useJob<Input = void>(job: BackupJob, onSaid: Say, run: (input: Input) => Promise<string | null>) {
  return useMutation({
    mutationKey: [JOB, job],
    mutationFn: run,
    gcTime: 0,
    onSuccess: said => said && onSaid(said),
    onError: problem => onSaid(problem.message),
  }).mutate;
}

export function useSaveNow(onSaid: Say) {
  const queries = useQueryClient();
  return useJob('save', onSaid, async () => {
    const { bytes } = await postToBrok('/brok/backup/now', {}, savedBackupSchema);
    void queries.invalidateQueries({ queryKey: BACKUPS });
    return `Backed up, ${sizeInWords(bytes)}`;
  });
}

export const useRestoreDay = (onSaid: Say) =>
  useJob('restore-day', onSaid, async (name: string) => {
    await postToBrok('/brok/backup/restore-auto', { name }, restoredSchema);
    return RESTORED;
  });

export const useExport = (onSaid: Say, pass: string, onDone: () => void) =>
  useJob('export', onSaid, async () => {
    const { bytes } = await postToBrok('/brok/backup/export', { pass }, savedBackupSchema);
    onDone();
    return `Saved to Downloads, ${sizeInWords(bytes)}. Keep the password, it cannot be recovered.`;
  });

export const useRestoreFile = (onSaid: Say, pass: string, onDone: () => void) =>
  useJob('restore-file', onSaid, async () => {
    const { cancelled } = await postToBrok('/brok/backup/restore-file', { pass }, restoredSchema);
    if (cancelled) return null;
    onDone();
    return RESTORED;
  });

export const useImport = (onSaid: Say, onAdded: () => void) =>
  useJob('import', onSaid, async (text: string) => {
    const { added, skipped } = await postToBrok('/brok/backup/import-memories', { text }, importedSchema);
    if (added) onAdded();
    const known = skipped ? `, ${skipped} already known` : '';
    return `Added ${added} ${added === 1 ? 'memory' : 'memories'}${known}`;
  });
