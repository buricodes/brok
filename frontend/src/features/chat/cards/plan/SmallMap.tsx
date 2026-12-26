import type { Spot } from '@shared/handyCards.ts';
import { pointOf } from '@shared/mapMath.ts';
import { StreetMap } from '@/components/streetMap/StreetMap.tsx';

const ZOOM = 16;
const SIZE = { width: 520, height: 92 };

export function SmallMap({ spot }: { spot: Spot }) {
  const at = pointOf(spot, ZOOM);
  return (
    <StreetMap zoom={ZOOM} centre={at} centres={[at]} size={SIZE} className="mt-8 h-92">
      <span className="absolute size-14 -translate-1/2 rounded-half bg-pink-mid shadow-plan-spot" />
    </StreetMap>
  );
}
