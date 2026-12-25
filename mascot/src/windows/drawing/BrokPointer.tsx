import { useEffect, useRef, useState } from 'react';
import type { DrawingBridge, PointerSpot } from './bridge.ts';

const SHOWN_MS = 4000;
const HELD_MS = 7000;

interface PointerState {
  spot: PointerSpot | null;
  isShown: boolean;
  isArriving: boolean;
}

export function BrokPointer({ mac }: { mac: DrawingBridge }) {
  const [{ spot, isShown, isArriving }, setPointer] = useState<PointerState>({
    spot: null,
    isShown: false,
    isArriving: true,
  });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const hide = () => setPointer(before => ({ ...before, isShown: false }));
    mac.onPointer(next => {
      clearTimeout(timer.current);
      if (!next) return hide();
      setPointer(before => ({ spot: next, isShown: true, isArriving: !before.isShown }));
      timer.current = setTimeout(hide, next.hold ? HELD_MS : SHOWN_MS);
    });
  }, [mac]);

  return (
    <div
      id="pointer"
      data-on={isShown ? '1' : '0'}
      aria-hidden="true"
      className={isArriving ? 'still' : undefined}
      style={{
        transform: spot ? `translate(${spot.x}px, ${spot.y}px)` : undefined,
        transitionDuration: spot?.glide && !isArriving ? `${spot.glide}ms, 150ms` : undefined,
      }}
    >
      <svg width="26" height="28" viewBox="0 0 26 28">
        <path
          d="M3 3l7.2 20.4 3.6-8.6 8.6-3.6z"
          fill="#FF2D96"
          stroke="#fff"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
      <span className="tag">{spot?.hold ? spot.label : ''}</span>
    </div>
  );
}
