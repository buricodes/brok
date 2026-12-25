import { useEffect, useState, type RefObject } from 'react';

export function useIsShown(place: RefObject<Element | null>) {
  const [isShown, setIsShown] = useState(false);
  useEffect(() => {
    if (!place.current) return;
    const watcher = new IntersectionObserver(seen => setIsShown(!!seen.at(-1)?.isIntersecting));
    watcher.observe(place.current);
    return () => watcher.disconnect();
  }, [place]);
  return isShown;
}
