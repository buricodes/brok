import { useEffect, type RefObject } from 'react';
import type { VoiceCheck } from './VoiceCheck.ts';

const QUIET = 0.04;
const WIDEST = 12;

export function useVoiceRings(stage: RefObject<HTMLElement | null>, check: VoiceCheck) {
  useEffect(() => {
    function draw() {
      request = requestAnimationFrame(draw);
      for (const dot of stage.current?.querySelectorAll<HTMLElement>('[data-mic]') ?? []) {
        const loud = Math.min(1, Math.sqrt(check.levelOf(dot.dataset.mic ?? '')) * 2.4);
        const ring = loud > QUIET ? `0 0 0 ${(loud * WIDEST).toFixed(1)}px var(--color-pink-ring)` : '';
        if (dot.style.boxShadow !== ring) dot.style.boxShadow = ring;
      }
    }
    let request = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(request);
  }, [stage, check]);
}
