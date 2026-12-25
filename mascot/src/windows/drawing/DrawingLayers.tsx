import { useEffect, useState } from 'react';
import type { DrawingBridge } from './bridge.ts';
import { BrokPointer } from './BrokPointer.tsx';
import { MarksLayer } from './MarksLayer.tsx';
import { PickedGlow } from './PickedGlow.tsx';

export function DrawingLayers({ mac }: { mac: DrawingBridge }) {
  const [isGlowing, setIsGlowing] = useState(false);
  useEffect(() => mac.onGlow(setIsGlowing), [mac]);
  return (
    <>
      <MarksLayer mac={mac} />
      <BrokPointer mac={mac} />
      <div id="glow" data-on={isGlowing ? '1' : '0'} aria-hidden="true" />
      <PickedGlow mac={mac} />
    </>
  );
}
