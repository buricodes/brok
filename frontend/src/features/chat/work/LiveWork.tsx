import type { ReactNode } from 'react';
import type { ChatRow } from '@shared/chat.ts';
import { TeamFace } from '@/components/TeamFace.tsx';
import { cn } from '@/lib/cn.ts';
import type { ChatAround } from '../chat.ts';
import { useChatTools } from '../chatTools.ts';
import { WHAT_IS_HAPPENING } from '../list/notes.tsx';
import { EditPreview } from './EditPreview.tsx';
import { Elapsed } from './Elapsed.tsx';
import { LiveReadings } from './LiveReadings.tsx';
import { StepIcon } from './StepIcon.tsx';
import { KIND_WORDS, stepKindOf } from './stepKinds.ts';
import { STEP_LINE, STEP_RING, StepRow } from './StepRow.tsx';
import { StepList } from './StepList.tsx';
import { StopStep } from './StopStep.tsx';
import { testCountsIn } from './testCounts.ts';
import { TestStrip } from './TestStrip.tsx';
import type { WorkProps } from './Work.tsx';

const SHOWN_STEPS = 3;
const SMALL_BUTTON =
  'inline-flex h-26 items-center gap-5 rounded-pill px-10 text-label leading-22 font-medium text-work-figure shadow-work-button hover:bg-fill disabled:opacity-50';

export function LiveWork({ steps, isOpen, onToggle, around }: WorkProps) {
  const { ask } = useChatTools();
  const pending = steps.find(({ b }) => b.status === 'pending');
  const earlier = Math.max(0, steps.length - SHOWN_STEPS);
  const hidden = isOpen ? 0 : earlier;
  return (
    <>
      <Heading steps={steps} pending={pending} around={around} />
      <StepList isLive>
        {earlier > 0 && <EarlierSteps count={earlier} isOpen={isOpen} onToggle={onToggle} />}
        {steps.slice(hidden).map((row, place) => (
          <StepRow key={row.id} row={row} nextAt={steps[hidden + place + 1]?.b.timestampMs} isLive />
        ))}
      </StepList>
      <LatestWork steps={steps} pending={pending} botId={around.bot.id} />
      {pending && (
        <div className="mt-6 ml-67 flex animate-work-rise-late gap-6">
          <button type="button" onClick={() => ask(WHAT_IS_HAPPENING)} className={SMALL_BUTTON}>
            <StepIcon name="talk" size={11} />
            What&apos;s happening?
          </button>
          <StopStep key={pending.id} botId={around.bot.id} className={SMALL_BUTTON} />
        </div>
      )}
    </>
  );
}

interface NowProps {
  steps: ChatRow[];
  pending?: ChatRow;
}

function Heading({ steps, pending, around }: NowProps & { around: ChatAround }) {
  const { bot, mainBot } = around;
  const current = pending ?? steps.at(-1);
  const [stepSince, jobSince] = [pending?.b.timestampMs, steps[0]?.b.timestampMs];
  return (
    <div className="flex items-center gap-10">
      <TeamFace mate={bot} mainBot={mainBot} size={24} />
      <h3 className="m-0 text-spoken leading-22 font-semibold tracking-ask whitespace-nowrap">
        {`${bot.name} is `}
        <span className="work-verb">{current && KIND_WORDS[stepKindOf(current.b)].doing}</span>
      </h3>
      <span className="ml-auto text-label leading-22 whitespace-nowrap text-text-quiet tabular-nums">
        {stepSince && (
          <>
            {'step '}
            <b className="font-semibold text-text">
              <Elapsed since={stepSince} />
            </b>
            {' · '}
          </>
        )}
        {jobSince && (
          <span>
            <Elapsed since={jobSince} />
          </span>
        )}
      </span>
    </div>
  );
}

interface EarlierStepsProps {
  count: number;
  isOpen: boolean;
  onToggle: () => void;
}

function EarlierSteps({ count, isOpen, onToggle }: EarlierStepsProps) {
  const words = `${count} earlier step${count > 1 ? 's' : ''}`;
  return (
    <button type="button" aria-expanded={isOpen} onClick={onToggle} className={cn(STEP_LINE, 'text-start')}>
      <span className={cn(STEP_RING, 'text-text-quiet')}>
        <StepIcon name="more" weight={2.2} />
      </span>
      <span className="truncate text-action leading-22 text-text-quiet">
        {isOpen ? `Hide ${words}` : words}
      </span>
    </button>
  );
}

const Part = ({ children }: { children: ReactNode }) => (
  <div className="mt-4 mb-4 ml-67 flex animate-work-rise flex-col gap-8">{children}</div>
);

function LatestWork({ steps, pending, botId }: NowProps & { botId: string }) {
  const edited = pending ?? steps.findLast(({ b }) => b.detail?.edit);
  const preview = edited?.b.detail?.edit && <EditPreview key={edited.id} detail={edited.b.detail} />;
  const tested = steps.findLast(({ b }) => stepKindOf(b) === 'test' && b.status !== 'pending');
  const counts = tested && testCountsIn(tested.b.result);
  return (
    <>
      {pending && (
        <Part>
          <LiveReadings botId={botId} />
          {preview}
        </Part>
      )}
      {!pending && preview && <Part>{preview}</Part>}
      {counts && (
        <Part key={tested.id}>
          <TestStrip stepId={tested.id} counts={counts} />
        </Part>
      )}
    </>
  );
}
