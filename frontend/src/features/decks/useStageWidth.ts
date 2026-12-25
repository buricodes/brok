import { useLayoutEffect, useState, type RefObject } from 'react';

const WIDEST = 1040;
const SHAPE = 16 / 9;

function widthOf(stage: HTMLElement) {
  const isFull = document.fullscreenElement === stage;
  const room = stage.parentElement;
  const width = isFull ? innerWidth : Math.min(room?.clientWidth ?? 0, WIDEST);
  const height = isFull ? innerHeight : (room?.clientHeight ?? 0);
  return Math.floor(Math.min(width, height * SHAPE));
}

export function useStageWidth(stage: RefObject<HTMLElement | null>, slide: string) {
  const [width, setWidth] = useState<number>();
  useLayoutEffect(() => {
    const element = stage.current;
    const room = element?.parentElement;
    if (!element || !room) return;
    const fit = () => setWidth(widthOf(element));
    fit();
    const watcher = new ResizeObserver(fit);
    watcher.observe(room);
    document.addEventListener('fullscreenchange', fit);
    return () => {
      watcher.disconnect();
      document.removeEventListener('fullscreenchange', fit);
    };
  }, [stage, slide]);
  return width;
}
