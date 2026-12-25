import type { Day, Idea } from '@shared/day.ts';
import { cn } from '@/lib/cn.ts';
import { PillButton } from '../parts/PillButton.tsx';
import { Strip } from '../parts/Strip.tsx';
import { closeUp, type Span } from '../runs.ts';
import { tellDay, type ReportTools } from '../useReport.ts';
import { sinceDate } from '../words.ts';

interface AboutDay {
  day: Day;
  span: Span;
}
interface IdeasProps extends AboutDay {
  ideas: Idea[];
  tools: ReportTools;
}

export function Ideas({ ideas, day, span, tools }: IdeasProps) {
  const offered = ideas.filter(({ state }) => state !== 'dismissed');
  if (!offered.length) return null;

  async function answer(id: string, action: string) {
    await tellDay('idea', { id, action });
    await tools.refreshSummary(day.date);
  }
  return (
    <div className="border-t border-line pt-22">
      <div className="mt-8 mb-12 flex items-center gap-12">
        <h2 className="m-0 text-day-heading font-mark tracking-ideas">Ideas from Brok</h2>
        <span className="text-day-small text-text-quiet">
          Small changes, each with the reason behind it. Try one at a time.
        </span>
      </div>
      <div className="grid grid-cols-[repeat(3,minmax(0,1fr))] gap-40 pb-28">
        {offered.map(idea => (
          <IdeaCard
            key={idea.id}
            idea={idea}
            isAlone={offered.length === 1}
            day={day}
            span={span}
            onAnswer={action => void answer(idea.id, action)}
          />
        ))}
      </div>
    </div>
  );
}

interface IdeaCardProps extends AboutDay {
  idea: Idea;
  isAlone: boolean;
  onAnswer: (action: string) => void;
}

function IdeaCard({ idea, isAlone, day, span, onAnswer }: IdeaCardProps) {
  const { title, body, kind, state, since, gainText, why, ranges } = idea;
  const isTrying = state === 'trying';
  const isGood = isTrying || kind === 'protect';
  return (
    <div
      className={cn(
        'min-w-0 gap-10',
        isAlone
          ? 'col-span-full grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] content-start gap-x-48 *:col-start-1'
          : 'flex flex-col',
      )}
    >
      <div className="flex items-center gap-8">
        <span
          className={cn(
            'rounded-pill px-9 py-3 text-day-label font-semibold tabular-nums',
            isGood ? 'bg-gain-good text-gain-good-text' : 'bg-gain text-pink-soft',
          )}
        >
          {isTrying ? `trying since ${sinceDate(since ?? '')}` : gainText || 'small win'}
        </span>
      </div>
      <h4 className="m-0 text-day-idea font-semibold tracking-lead text-balance">{title}</h4>
      <p className={cn('m-0 text-day-idea-body text-pretty text-text-soft', isAlone && 'max-w-reading')}>
        {body}
      </p>
      {(!!why?.length || !!ranges?.length) && (
        <Why
          idea={idea}
          day={day}
          span={span}
          className={isAlone ? 'col-start-2! row-span-4 row-start-1 self-start' : ''}
        />
      )}
      <div className="mt-auto flex gap-8">
        <Answers idea={idea} onAnswer={onAnswer} />
      </div>
    </div>
  );
}

function Why({
  idea: { kind, why, ranges },
  day,
  span,
  className,
}: AboutDay & { idea: Idea; className: string }) {
  const near = ranges?.length ? closeUp(day, span, ranges) : undefined;
  return (
    <div className={cn('flex flex-col gap-8 border-s-2 border-fill py-2 ps-14', className)}>
      <span className="text-day-tiny font-semibold tracking-lane text-text-faint uppercase">
        {kind === 'protect' ? 'What made it work' : 'Why Brok thinks so'}
      </span>
      {near && (
        <Strip
          runs={near.runs}
          span={near.near}
          height={10}
          width={260}
          isStill
          isLit={({ isHit }) => !!isHit}
        />
      )}
      <ul className="m-0 ps-16 text-day-why text-text-soft">
        {why?.map(reason => (
          <li key={reason}>{reason}</li>
        ))}
      </ul>
    </div>
  );
}

function Answers({ idea: { kind, state }, onAnswer }: { idea: Idea; onAnswer: (action: string) => void }) {
  if (state === 'trying')
    return (
      <PillButton look="quiet" onClick={() => onAnswer('undo')}>
        Stop trying
      </PillButton>
    );
  if (state === 'kept') return <span className="text-day-note text-text-quiet">Kept</span>;
  if (kind === 'protect') return <PillButton onClick={() => onAnswer('keep')}>Keep this</PillButton>;
  return (
    <>
      <PillButton look="main" onClick={() => onAnswer('try')}>
        Try it tomorrow
      </PillButton>
      <PillButton look="quiet" onClick={() => onAnswer('dismiss')}>
        Not for me
      </PillButton>
    </>
  );
}
