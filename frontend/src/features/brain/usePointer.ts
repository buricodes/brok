import { useEffect, useEffectEvent, useRef, useState, type PointerEvent, type RefObject } from 'react';
import type { Point } from './sky/Camera.ts';
import type { Sky } from './sky/Sky.ts';
import type { Star } from './sky/Graph.ts';

const STILL = 3;

interface PointerListeners {
  onPress: (star: Star | null) => void;
  onLook: (star: Star) => void;
}

export function usePointer(
  canvas: RefObject<HTMLCanvasElement | null>,
  sky: RefObject<Sky | null>,
  { onPress, onLook }: PointerListeners,
) {
  const last = useRef<(Point & { hasMoved: boolean }) | null>(null);
  const [cursor, setCursor] = useState<'grab' | 'grabbing' | 'pointer'>('grab');

  const zoom = useEffectEvent((event: WheelEvent) => {
    event.preventDefault();
    sky.current?.camera.zoomAt({ x: event.offsetX, y: event.offsetY }, event.deltaY);
  });
  useEffect(() => {
    const drawing = canvas.current;
    const listen = (event: WheelEvent) => zoom(event);
    drawing?.addEventListener('wheel', listen, { passive: false });
    return () => drawing?.removeEventListener('wheel', listen);
  }, [canvas]);

  const pointOf = ({ nativeEvent }: { nativeEvent: MouseEvent }) => ({
    x: nativeEvent.offsetX,
    y: nativeEvent.offsetY,
  });
  function letGo() {
    last.current = null;
    sky.current?.letGo();
    setCursor(sky.current?.isOverStar ? 'pointer' : 'grab');
  }
  function drag(event: PointerEvent, from: Point & { hasMoved: boolean }) {
    const point = pointOf(event);
    if (Math.abs(point.x - from.x) + Math.abs(point.y - from.y) > STILL) from.hasMoved = true;
    sky.current?.drag(point, from);
    if (!sky.current?.held) Object.assign(from, point);
  }

  return {
    cursor,
    onPointerDown(event: PointerEvent<HTMLCanvasElement>) {
      if (event.button || !sky.current) return;
      const point = pointOf(event);
      last.current = { ...point, hasMoved: false };
      sky.current.grab(point);
      event.currentTarget.setPointerCapture(event.pointerId);
      setCursor('grabbing');
    },
    onPointerMove(event: PointerEvent) {
      if (last.current) return drag(event, last.current);
      setCursor(sky.current?.hover(pointOf(event)) ? 'pointer' : 'grab');
    },
    onPointerUp() {
      const wasPress = last.current && !last.current.hasMoved;
      const star = sky.current?.held ?? null;
      letGo();
      if (wasPress) onPress(star);
    },
    onPointerLeave() {
      sky.current?.hover(null);
    },
    onContextMenu(event: React.MouseEvent) {
      event.preventDefault();
      event.stopPropagation();
      letGo();
      const star = sky.current?.starAt(pointOf(event));
      if (star && star.type !== 'bot') onLook(star);
    },
  };
}
