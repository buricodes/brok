import { nth } from '../parts/order.ts';
import { useNotch } from '../state/useNotch.ts';

const WORTH_SAYING = 80;

export function PlanRow({ place }: { place: number }) {
  const { percent, out } = useNotch().news.plan;
  if (out)
    return (
      <div className="in text-12 text-amber" style={nth(place)}>
        Out of Claude usage for now. Bots wait until it resets.
      </div>
    );
  if (!percent || percent < WORTH_SAYING) return null;
  return (
    <div className="in flex items-center gap-10 text-12 text-amber" style={nth(place)}>
      <span className="flex-1">Plan at {percent}% used</span>
      <span className="bar h-4 w-72 bg-[#2a2418]">
        <i className="bg-amber" style={{ width: `${percent}%` }} />
      </span>
    </div>
  );
}
