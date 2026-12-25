import { useEffect, useEffectEvent } from 'react';
import { isPreferred } from '@/lib/preferences.ts';
import { useStore } from '@/lib/Store.ts';
import type { ChatLine } from '../list/chatLines.ts';
import { hiddenPreviews } from './HiddenPreviews.ts';
import { linkedPages } from './LinkedPages.ts';
import { isPullRequest, linksIn } from './linksIn.ts';
import { openedFiles } from './OpenedFiles.ts';

const LATEST_ROWS = 12;
const LATEST_PULL_REQUESTS = 4;
const LOOK_AGAIN_MS = 20_000;

export const arePreviewsOn = () => isPreferred('links', true);
const linksOf = (lines: ChatLine[]) =>
  arePreviewsOn() ? lines.map(line => (line.kind === 'links' ? linksIn(line.text) : [])) : [];
const isChatInSight = () => !document.hidden && !!document.getElementById('chat')?.clientHeight;

export function useLinkNews() {
  useStore(linkedPages);
  useStore(hiddenPreviews);
  useStore(openedFiles);
}

export function useLinkedPages(lines: ChatLine[]) {
  const askAgain = useEffectEvent(() => {
    if (!isChatInSight()) return;
    const requests = linksOf(lines)
      .flat()
      .filter(link => isPullRequest(link) && linkedPages.pageOf(link)?.pr);
    linkedPages.ask(requests.slice(-LATEST_PULL_REQUESTS).filter(linkedPages.isOld));
  });

  useEffect(() => {
    const unknown = linksOf(lines)
      .map(links => links.filter(link => !linkedPages.isKnown(link)))
      .filter(links => links.length);
    linkedPages.ask(unknown.slice(-LATEST_ROWS).flat());
  });
  useEffect(() => {
    const timer = setInterval(() => askAgain(), LOOK_AGAIN_MS);
    return () => clearInterval(timer);
  }, []);
}
