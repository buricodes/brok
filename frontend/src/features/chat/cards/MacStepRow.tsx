import type { MacStep } from '@shared/macWork.ts';
import { cn } from '@/lib/cn.ts';
import { durationWords } from '@/lib/duration.ts';
import { StepIcon } from '../work/StepIcon.tsx';
import type { StepIconName } from '../work/stepKinds.ts';
import { STEP_LINE, STEP_RING } from '../work/StepRow.tsx';

const ICONS: Record<string, StepIconName> = {
  open: 'web',
  place: 'web',
  find: 'search',
  look: 'search',
  scroll: 'search',
  read: 'read',
  type: 'edit',
  fill: 'edit',
  focus: 'edit',
  capture: 'down',
  say: 'talk',
};

export function MacStepRow({ step, isNow }: { step: MacStep; isNow: boolean }) {
  const { words, kind = '', ms = 0, isEarly } = step;
  return (
    <div className={cn(STEP_LINE, 'animate-work-rise-quick')}>
      <span
        className={cn(
          STEP_RING,
          isNow ? 'text-pink-mid shadow-work-now' : 'text-text-quiet shadow-work-step',
        )}
      >
        <StepIcon name={ICONS[kind] ?? 'spark'} />
      </span>
      <span
        className={cn('truncate text-small leading-22', isNow ? 'font-medium text-text' : 'text-text-soft')}
      >
        {words}
        {isEarly && <span className="text-pink-soft">, while you were still speaking</span>}
      </span>
      <span className="text-label leading-22 text-text-faint tabular-nums">
        {!isNow && ms > 0 && durationWords(Math.max(ms, 1000))}
      </span>
    </div>
  );
}
