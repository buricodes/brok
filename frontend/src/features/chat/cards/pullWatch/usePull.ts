import { pullFilesSchema, type PullFile, type PullWatch } from '@shared/pullWatch.ts';
import { callBrok } from '@/lib/api.ts';
import { openOutside } from '@/lib/openOutside.ts';
import { doneSchema } from '@/lib/saving.ts';
import { useStore } from '@/lib/Store.ts';
import type { ChatAround } from '../../chat.ts';
import { keptStates } from '../shared/keptStates.ts';
import { usePresses } from '../shared/usePresses.ts';

const openedOf = keptStates<{ files: PullFile[] | null }>({ files: null });

export function usePull({ id, link, head }: PullWatch, { bot, tools }: ChatAround) {
  const opened = openedOf(id);
  const { files } = useStore(opened);
  const { press, isBusy } = usePresses(tools.note);
  const card = { agentId: bot.id, id };
  return {
    files,
    isBusy,
    merge: () => press('merge', () => callBrok('pull-merge', { ...card, head }, doneSchema)),
    toggleFiles: () =>
      press('files', async () => {
        const next = files ? null : (await callBrok('pull-files', card, pullFilesSchema)).files;
        opened.change({ files: next });
      }),
    open: () => openOutside(link),
  };
}

export type PullTools = ReturnType<typeof usePull>;
