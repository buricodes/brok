import { useEffect, useEffectEvent, type RefObject } from 'react';
import type { InboxView } from './useInboxView.ts';

const ELSEWHERE = 'aside, #modal';

function useKeysInside(page: RefObject<HTMLElement | null>, onKey: (event: KeyboardEvent) => void) {
  const act = useEffectEvent(onKey);
  useEffect(() => {
    let isInside = false;
    const notice = ({ target }: Event) => {
      if (!(target instanceof Element)) return;
      if (page.current?.contains(target)) isInside = true;
      else if (target.closest(ELSEWHERE)) isInside = false;
    };
    const listen = (event: KeyboardEvent) => {
      const { target } = event;
      if (isInside && (target === document.body || page.current?.contains(target as Node))) act(event);
    };
    document.addEventListener('pointerdown', notice, true);
    document.addEventListener('focusin', notice);
    document.addEventListener('keydown', listen);
    return () => {
      document.removeEventListener('pointerdown', notice, true);
      document.removeEventListener('focusin', notice);
      document.removeEventListener('keydown', listen);
    };
  }, [page]);
}

export function useInboxKeys(
  page: RefObject<HTMLElement | null>,
  search: RefObject<HTMLInputElement | null>,
  { chosen, step, close, archive, changes }: InboxView,
) {
  useKeysInside(page, event => {
    const { key, target } = event;
    const field = (target as Element).closest<HTMLElement>('input,textarea');
    if (field) {
      if (key === 'Escape') field.blur();
    } else if (key === 'ArrowDown' || key === 'j') {
      event.preventDefault();
      step(1);
    } else if (key === 'ArrowUp' || key === 'k') {
      event.preventDefault();
      step(-1);
    } else if (key === 'Escape') close();
    else if (key === '/') {
      event.preventDefault();
      search.current?.focus();
    } else if (!chosen || chosen.need) return;
    else if (key === 'e') void archive(chosen);
    else if (key === 'u') void changes.setRead(chosen.id, !chosen.read);
  });
}
