import type { ChatRow } from '@shared/chat.ts';
import { cn } from '@/lib/cn.ts';
import { durationWords } from '@/lib/duration.ts';
import { StepIcon } from './StepIcon.tsx';
import { KIND_WORDS, stepKindOf } from './stepKinds.ts';
import { StepList } from './StepList.tsx';
import { StepRow } from './StepRow.tsx';
import type { WorkProps } from './Work.tsx';

const MOST_KINDS = 3;

function summaryOf(steps: ChatRow[], failed: number) {
  const start = steps[0]?.b.timestampMs ?? 0;
  const end = Math.max(...steps.map(({ b }) => b.doneMs || b.timestampMs || 0));
  const kinds = new Set(steps.map(({ b }) => KIND_WORDS[stepKindOf(b)].doing));
  return [
    end > start && durationWords(end - start),
    [...kinds].slice(0, MOST_KINDS).join(', '),
    failed && `${failed} failed`,
  ]
    .filter(Boolean)
    .join(' · ');
}

export function DoneWork({ steps, isOpen, onToggle }: WorkProps) {
  const failed = steps.filter(({ b }) => b.status === 'failed').length;
  return (
    <>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={onToggle}
        className="flex items-center gap-10 py-4 text-start text-small leading-22"
      >
        <span
          className={cn(
            'grid size-20 flex-none place-items-center rounded-half',
            failed ? 'bg-work-some-failed text-red' : 'bg-work-all-done text-green',
          )}
        >
          <StepIcon name={failed ? 'cross' : 'check'} size={11} weight={2} />
        </span>
        <b className="font-medium">{`${steps.length} step${steps.length > 1 ? 's' : ''}`}</b>
        <span className="min-w-0 truncate text-text-faint">{summaryOf(steps, failed)}</span>
        <span className={cn('work-chevron-motion grid text-text-faint', isOpen && 'rotate-180')}>
          <StepIcon name="chevron" />
        </span>
      </button>
      {isOpen && (
        <StepList>
          {steps.map((row, place) => (
            <StepRow key={row.id} row={row} nextAt={steps[place + 1]?.b.timestampMs} isLive={false} />
          ))}
        </StepList>
      )}
    </>
  );
}
