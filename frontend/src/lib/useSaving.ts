import { useMutation } from '@tanstack/react-query';
import type { z } from 'zod';
import type { savedFilesSchema } from '@shared/chatFiles.ts';
import { wordsOf } from './saving.ts';
import { useWindowActions } from './windowActions.ts';

type Save = () => Promise<z.infer<typeof savedFilesSchema>>;

export function useSaving() {
  const { note, revealFile } = useWindowActions();
  const { mutate, reset, isPending, data } = useMutation({
    mutationFn: (save: Save) => save(),
    onError: problem => note(wordsOf(problem)),
  });
  const [savedPlace] = data?.saved ?? [];
  return {
    isSaving: isPending,
    isSaved: !!savedPlace,
    missing: data?.missing ?? 0,
    save: mutate,
    startAgain: reset,
    showSaved: () => savedPlace && revealFile(savedPlace, false),
  };
}
export type Saving = ReturnType<typeof useSaving>;
