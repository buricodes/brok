import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { wentSchema } from '@shared/folders.ts';
import { callBrok } from '@/lib/api.ts';
import type { ChatAround } from '../../chat.ts';
import { usePresses } from '../shared/usePresses.ts';

export const looksKey = (folderId: string) => ['folder-looks', folderId];

export function useGoTo(folderId: string, { bot, tools }: ChatAround) {
  const queries = useQueryClient();
  const { press, isBusy } = usePresses(tools.note);
  const [asks, setAsks] = useState<{ lookId: string; words: string } | null>(null);

  const go = (lookId: string, isSure = false) =>
    void press('go', async () => {
      const { needsYes } = await callBrok(
        'folder-go',
        { agentId: bot.id, folderId, lookId, isSure },
        wentSchema,
      );
      setAsks(needsYes ? { lookId, words: needsYes } : null);
      await queries.invalidateQueries({ queryKey: looksKey(folderId) });
    });

  return { go, isGoing: isBusy('go'), asks, forget: () => setAsks(null) };
}
