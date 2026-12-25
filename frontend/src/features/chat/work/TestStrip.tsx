import { cn } from '@/lib/cn.ts';
import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';
import { useFirstLook } from './firstLook.ts';
import { StepIcon } from './StepIcon.tsx';
import { stripOf, type TestCounts } from './testCounts.ts';

const Dot = () => <span className="text-work-dot">·</span>;

export function TestStrip({ stepId, counts }: { stepId: string; counts: TestCounts }) {
  const { passed, failed, names } = counts;
  return (
    <div className="flex flex-col gap-7">
      <div className="flex items-baseline gap-8 text-action leading-22 text-text-quiet">
        <Total stepId={stepId} total={passed + failed} />
        <span>tests</span>
        <Dot />
        <span className="text-green">{`${passed} passed`}</span>
        {failed > 0 && (
          <>
            <Dot />
            <span className="text-problem">{`${failed} failed`}</span>
          </>
        )}
      </div>
      <div className="flex h-10 gap-1 overflow-hidden rounded-mark">
        {stripOf(counts).map((isRed, place) => (
          <i
            key={place}
            style={{ '--place': place }}
            className={cn('origin-bottom animate-work-cell', isRed ? 'flex-2 bg-red' : 'flex-1 bg-green')}
          />
        ))}
      </div>
      {names.length > 0 && (
        <div>
          {names.map(name => (
            <div
              key={name}
              className="flex items-center gap-8 truncate font-code text-tiny leading-[normal] text-problem"
            >
              <StepIcon name="cross" size={10} weight={1.8} />
              {name}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Total({ stepId, total }: { stepId: string; total: number }) {
  const [isFirst, endFirst] = useFirstLook(`tests ${stepId}`);
  const isCounting = isFirst && !prefersLessMotion();
  return (
    <b
      style={{ '--total': total }}
      onAnimationEnd={endFirst}
      className={cn(
        'text-heading leading-22 font-semibold text-text tabular-nums',
        isCounting && 'work-count',
      )}
    >
      {isCounting ? '' : total}
    </b>
  );
}
