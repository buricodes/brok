import { useLayoutEffect, useRef } from 'react';
import type { LibraryView } from './useLibraryView.ts';

const quietly = { focusVisible: false, preventScroll: true };

export function useFolderScroll(view: LibraryView) {
  const page = useRef<HTMLDivElement>(null);
  const top = useRef(0);
  const afterDraw = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    afterDraw.current?.();
    afterDraw.current = null;
  });
  const scroller = () => page.current?.closest('#page');
  const scrollTo = (place: number) => {
    const box = scroller();
    if (box) box.scrollTop = place;
  };
  const focusOn = (selector: string) => page.current?.querySelector<HTMLElement>(selector)?.focus(quietly);

  function openFolder(name: string) {
    top.current = scroller()?.scrollTop ?? 0;
    view.openFolder(name);
    afterDraw.current = () => {
      scrollTo(0);
      focusOn('[data-part=heading] button');
    };
  }
  function openSetAside() {
    view.openSetAside();
    afterDraw.current = () => scrollTo(0);
  }
  function leaveFolder() {
    const name = view.folder;
    view.leaveFolder();
    afterDraw.current = () => {
      scrollTo(top.current);
      focusOn(`[data-folder="${CSS.escape(name)}"]`);
    };
  }
  return { page, openFolder, openSetAside, leaveFolder };
}
