import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';

const RESIZE_PAUSE_MS = 160;

export function useTooWide(text: string, isWrapped: boolean) {
  const box = useRef<HTMLPreElement>(null);
  const [isTooWide, setIsTooWide] = useState(isWrapped);
  const measure = useEffectEvent(() => {
    const { clientWidth = 0, scrollWidth = 0 } = box.current ?? {};
    if (clientWidth) setIsTooWide(isWrapped || scrollWidth > clientWidth + 1);
  });

  useLayoutEffect(() => measure(), [text]);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function measureSoon() {
      clearTimeout(timer);
      timer = setTimeout(() => measure(), RESIZE_PAUSE_MS);
    }
    addEventListener('resize', measureSoon);
    return () => {
      clearTimeout(timer);
      removeEventListener('resize', measureSoon);
    };
  }, []);

  return { box, isTooWide };
}
