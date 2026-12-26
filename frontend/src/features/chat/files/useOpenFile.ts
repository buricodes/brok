import type { MouseEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { factsQuery } from '@/lib/chatFiles.ts';
import { isPlainPress, useWindowActions } from '@/lib/windowActions.ts';
import { useChatTools } from '../chatTools.ts';
import type { ChatFile } from './chatFile.ts';

export function useOpenFile({ place, path: ownPath, folder }: ChatFile) {
  const { openFile } = useChatTools();
  const { revealFile } = useWindowActions();
  const { data: facts, isSuccess, refetch } = useQuery({ ...factsQuery(place), enabled: !folder });
  const path = facts?.path ?? ownPath;
  return {
    facts,
    path,
    isGone: !folder && isSuccess && !path,
    open(event: MouseEvent) {
      const isPlain = isPlainPress(event);
      if (isPlain && facts && facts.kind !== 'other') openFile(place);
      else if (path) revealFile(path, isPlain);
      else void refetch();
    },
  };
}
