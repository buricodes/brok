import { useQuery, useQueryClient } from '@tanstack/react-query';
import { googleFilesSchema, type FileMode, type GoogleFile, type GoogleFiles } from '@shared/googleFiles.ts';
import { callBrok } from '@/lib/api.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';

const GOOGLE_FILES = ['gfiles'];

export const useGoogleFiles = () =>
  useQuery({ queryKey: GOOGLE_FILES, queryFn: () => callBrok('gfiles', {}, googleFilesSchema) });

export function useGoogleChanges(onSaid: (message: string) => void) {
  const queries = useQueryClient();

  const send = async (action: string, input: object = {}) =>
    queries.setQueryData(GOOGLE_FILES, await callBrok(action, input, googleFilesSchema));

  const show = (id: string, change: Partial<GoogleFile>) =>
    queries.setQueryData<GoogleFiles>(
      GOOGLE_FILES,
      saved =>
        saved && {
          ...saved,
          files: saved.files.map(file => (file.id === id ? { ...file, ...change } : file)),
        },
    );

  async function attempt(action: string, input?: object) {
    try {
      await send(action, input);
      return true;
    } catch (problem) {
      onSaid(wordsOf(problem));
      return false;
    }
  }

  const ask = (action: string, input: object = {}) =>
    void callBrok(action, input, doneSchema).catch(problem => onSaid(wordsOf(problem)));

  return {
    pick: () => attempt('gfiles-pick'),
    openPickerAgain: () => ask('gfiles-reopen'),
    stopPicking: () => attempt('gfiles-cancel'),
    saveKey: (id: string, secret: string) => send('gfiles-client', { id, secret }),
    useAnotherKey: () => attempt('gfiles-unclient'),
    disconnect: (email: string) => attempt('gfiles-out', { email }),
    open: (id: string) => ask('gfiles-open', { id }),
    takeAway: (id: string) => attempt('gfiles-remove', { id }),
    async setMode(id: string, mode: FileMode) {
      show(id, { mode });
      const isSaved = await attempt('gfiles-mode', { id, mode });
      if (!isSaved) await queries.invalidateQueries({ queryKey: GOOGLE_FILES });
    },
    allow(id: string, bots: string[]) {
      show(id, { bots });
      void attempt('gfiles-bots', { id, bots });
    },
  };
}
export type GoogleChanges = ReturnType<typeof useGoogleChanges>;
