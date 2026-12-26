import { pullFilesSchema, type PullFiles, type PullWatch } from '@shared/pullWatch.ts';
import { callBrok } from '@/lib/api.ts';
import { openOutside } from '@/lib/openOutside.ts';
import { doneSchema } from '@/lib/saving.ts';
import { useStore } from '@/lib/Store.ts';
import type { ChatAround } from '../../chat.ts';
import { keptStates } from '../shared/keptStates.ts';
import { usePresses } from '../shared/usePresses.ts';

const openedOf = keptStates<{ found: PullFiles | null }>({ found: null });

export function usePull({ id, link, head }: PullWatch, { bot, tools }: ChatAround) {
  const opened = openedOf(id);
  const { found } = useStore(opened);
  const files = found?.head === head ? found : null;
  const { press, isBusy } = usePresses(tools.note);
  const card = { agentId: bot.id, id };
  return {
    files,
    isBusy,
    merge: () => press('merge', () => callBrok('pull-merge', { ...card, head }, doneSchema)),
    toggleFiles: () =>
      press('files', async () => {
        opened.change({ found: files ? null : await callBrok('pull-files', card, pullFilesSchema) });
      }),
    open: () => openOutside(link),
  };
}

export type PullTools = ReturnType<typeof usePull>;
