import { useEffect, useEffectEvent } from 'react';
import type { Page } from '@shared/pages.ts';
import type { BotLook } from '@shared/usage.ts';
import { usePages } from '@/lib/usePages.ts';
import { OpenPage } from './OpenPage.tsx';

export interface MenuActions {
  fresh: () => void;
  pdf: () => void;
  name: () => void;
  past: () => void;
  bin: () => void;
}

export interface ViewerProps {
  isFull: boolean;
  bots: BotLook[];
  mainBot: string;
  workingBots: string[];
  onBack: () => void;
  onClose: () => void;
  onMenu: (button: HTMLElement, page: Page, actions: MenuActions) => void;
  onVersions: (button: HTMLElement, page: Page, onChosen: (version: number) => void) => void;
  onSaid: (words: string) => void;
}

interface PageViewerProps extends ViewerProps {
  id: string;
}

export function PageViewer({ id, ...viewer }: PageViewerProps) {
  const { data } = usePages();
  const page = data?.list.find(one => one.id === id);
  const isGone = !!data && !page;
  const leave = useEffectEvent(viewer.isFull ? viewer.onBack : viewer.onClose);
  useEffect(() => {
    if (isGone) leave();
  }, [isGone]);
  return page && <OpenPage page={page} {...viewer} />;
}
