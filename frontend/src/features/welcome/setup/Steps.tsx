import type { SetupItem } from '@shared/welcome.ts';
import { cn } from '@/lib/cn.ts';
import { Tick } from '../parts/Tick.tsx';
import { sizeInWords } from './itemWords.ts';

export function DoneStep({ children }: { children: string }) {
  return (
    <ol>
      <li className="grid grid-cols-[22px_minmax(0,1fr)] gap-12 py-5 text-dim">
        <Tick label="Done" className="mt-4 size-16" />
        <span>{children}</span>
      </li>
    </ol>
  );
}

function Download({ done, total }: { done: number; total: number }) {
  return (
    <div className="ms-34 mt-4 mb-6 grid gap-6 text-welcome-tab text-dim tabular-nums">
      <i className="block h-5 max-w-320 overflow-hidden rounded-mark bg-pull">
        <span
          className="block h-full origin-left rounded-mark bg-pink-soft transition-transform duration-900 ease-linear"
          style={{ transform: `scaleX(${(done / total).toFixed(3)})` }}
        />
      </i>
      <span>{`${sizeInWords(done)} of ${sizeInWords(total)}`}</span>
    </div>
  );
}

export function Steps({ item, isAuto }: { item: SetupItem; isAuto: boolean }) {
  const job = isAuto ? item.job : null;
  return (
    <ol>
      {(isAuto ? item.auto : item.hand).map((step, place) => {
        const isPast = !!job && place < job.at;
        const isNow = !!job && place === job.at;
        return (
          <div key={place} className="contents">
            <li
              className={cn(
                'grid grid-cols-[22px_minmax(0,1fr)] gap-12 py-5',
                isPast ? 'text-dim' : isNow ? 'text-text' : 'text-nav',
              )}
            >
              {isPast ? (
                <Tick label="Done" className="mt-4 size-16" />
              ) : isNow && job.state === 'run' ? (
                <span className="mt-4 size-16 animate-welcome-spin rounded-button border-2 border-spinner border-t-pink-soft" />
              ) : (
                <span className="font-semibold text-dim tabular-nums">{place + 1}</span>
              )}
              <span>{step}</span>
            </li>
            {isNow && !!job.total && <Download done={job.done} total={job.total} />}
          </div>
        );
      })}
    </ol>
  );
}
