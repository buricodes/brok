import { useLayoutEffect, useRef } from 'react';

const NEAR_END = 80;
const reader = { isAtEnd: true };

export function useStayAtEnd(isHeldStill: boolean) {
  const box = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (box.current && reader.isAtEnd && !isHeldStill) box.current.scrollTop = box.current.scrollHeight;
  });
  return {
    box,
    goToTop() {
      if (box.current) box.current.scrollTop = 0;
    },
    onScroll() {
      if (!box.current) return;
      const { scrollHeight, scrollTop, clientHeight } = box.current;
      reader.isAtEnd = scrollHeight - scrollTop - clientHeight < NEAR_END;
    },
  };
}
