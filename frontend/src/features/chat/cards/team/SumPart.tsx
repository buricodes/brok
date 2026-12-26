import type { TeamWork } from '@shared/postedCards.ts';
import { useCounted } from '@/lib/useCounted.ts';
import { limitInWords, moneyInWords } from './teamWords.ts';

const LEAST_SHOWN = 0.004;

export function SumPart({ amount, team }: { amount: number; team: TeamWork }) {
  const counted = useCounted(amount);
  const shown = counted === amount ? amount : Math.round(counted);
  const share = team.limit ? Math.min(1, Math.max(LEAST_SHOWN, amount / team.limit)) : 0;
  return (
    <div className="mt-4">
      <p className="m-0 flex flex-wrap items-baseline gap-x-8">
        <b className="text-title font-semibold tracking-ask tabular-nums">
          {moneyInWords(shown, team.currency)}
        </b>
        <span className="text-small text-dim">{limitInWords(amount, team)}</span>
      </p>
      {share > 0 && (
        <div className="mt-6 h-3 overflow-hidden rounded-pill bg-connector">
          <div className="team-sum-line size-full rounded-pill bg-pink-mid" style={{ scale: `${share} 1` }} />
        </div>
      )}
    </div>
  );
}
