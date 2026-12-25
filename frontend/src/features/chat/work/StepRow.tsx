import type { ChatRow } from '@shared/chat.ts';
import { cn } from '@/lib/cn.ts';
import { durationWords } from '@/lib/duration.ts';
import { useKeptState } from '@/lib/useKeptState.ts';
import { keepEndInView } from '../chatPlace.ts';
import { Elapsed } from './Elapsed.tsx';
import { useFirstLook } from './firstLook.ts';
import { Mark } from './Mark.tsx';
import { KIND_WORDS, stepKindOf } from './stepKinds.ts';
import { StepWords } from './StepWords.tsx';

const LOOKS = {
  now: {
    circle:
      "text-pink-mid shadow-work-now before:absolute before:-inset-3 before:animate-turn before:rounded-half before:border-[1.5px] before:border-solid before:border-transparent before:border-t-pink-mid before:border-r-work-tail before:content-['']",
    words: 'font-medium text-text',
    time: 'font-semibold text-pink-soft',
  },
  failed: { circle: 'text-red shadow-work-failed', words: 'text-text-soft', time: 'text-text-faint' },
  left: { circle: 'text-text-faint shadow-work-step', words: 'text-text-quiet', time: 'text-text-faint' },
  done: { circle: 'text-green shadow-work-step', words: 'text-text-soft', time: 'text-text-faint' },
};

function lookOf(status = '', isLive: boolean) {
  if (status === 'pending') return isLive ? 'now' : 'left';
  return status === 'failed' ? 'failed' : 'done';
}

function iconOf(row: ChatRow, look: keyof typeof LOOKS) {
  if (look === 'done') return 'check';
  return look === 'failed' ? 'cross' : KIND_WORDS[stepKindOf(row.b)].icon;
}

export const STEP_LINE = 'relative grid min-h-28 grid-cols-work-step items-center gap-11';
export const STEP_RING = 'relative grid size-22 place-items-center rounded-half bg-page';

interface StepRowProps {
  row: ChatRow;
  nextAt?: number;
  isLive: boolean;
}

export function StepRow({ row, nextAt, isLive }: StepRowProps) {
  const { b, id } = row;
  const [isFirst] = useFirstLook(id);
  const [isOpen, setIsOpen] = useKeptState(`step ${id}`, false);
  const look = lookOf(b.status, isLive);
  const { circle, words, time } = LOOKS[look];
  const endedAt = b.doneMs || nextAt;
  const took = endedAt ? endedAt - (b.timestampMs ?? 0) : 0;
  return (
    <>
      <div className={cn(STEP_LINE, isLive ? isFirst && 'animate-work-step-in' : 'animate-work-rise-quick')}>
        <span className={cn(STEP_RING, circle)}>
          <Mark name={iconOf(row, look)} isNow={look === 'now'} isNew={isLive && isFirst} />
        </span>
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => keepEndInView(() => setIsOpen(!isOpen))}
          className={cn('truncate text-start text-small leading-22', words)}
        >
          <StepWords body={b} isNow={look === 'now'} />
        </button>
        <span className={cn('text-label leading-22 tabular-nums', time)}>
          {look === 'now' ? <Elapsed since={b.timestampMs ?? 0} /> : took ? durationWords(took) : ''}
        </span>
      </div>
      {isOpen && b.result && (
        <pre className="mt-2 mb-6 ml-33 max-h-220 overflow-auto rounded-field bg-work-paper px-10 py-8 font-mono text-day-mini whitespace-pre-wrap text-text-soft shadow-work-paper">
          {b.result}
        </pre>
      )}
    </>
  );
}
