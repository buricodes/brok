import type { MacWork } from '@shared/macWork.ts';
import { TeamFace } from '@/components/TeamFace.tsx';
import { callBrok } from '@/lib/api.ts';
import { cn } from '@/lib/cn.ts';
import { durationWords } from '@/lib/duration.ts';
import { doneSchema } from '@/lib/saving.ts';
import { useKeptState } from '@/lib/useKeptState.ts';
import type { ChatAround } from '../chat.ts';
import { keepEndInView } from '../chatPlace.ts';
import { Elapsed } from '../work/Elapsed.tsx';
import { StepIcon } from '../work/StepIcon.tsx';
import { StepList } from '../work/StepList.tsx';
import type { CardProps } from './Card.tsx';
import { usePresses } from './shared/usePresses.ts';
import { MacStepRow } from './MacStepRow.tsx';

const SMALL_BUTTON =
  'inline-flex h-26 items-center rounded-pill px-10 text-label leading-22 font-medium text-work-figure shadow-work-button hover:bg-fill disabled:opacity-50';
const ENDINGS = { working: '', done: 'On your Mac', stopped: 'Stopped by you', unfinished: 'Not finished' };
const SHOWN_LIVE = 6;

export function MacCard({ row, around }: CardProps) {
  const work = row.b.message?.mac;
  if (!work) return null;
  return (
    <div className="work-calm flex w-work max-w-full flex-col items-stretch py-6">
      {work.status === 'working' ? (
        <LiveMac work={work} around={around} />
      ) : (
        <DoneMac work={work} rowId={row.id} />
      )}
    </div>
  );
}

function LiveMac({ work, around: { bot, mainBot, tools } }: { work: MacWork; around: ChatAround }) {
  const { steps, where, isWaiting, startedAt } = work;
  const { press, isBusy } = usePresses(tools.note);
  const ask = (op: string) => press(op, () => callBrok(op, { agentId: bot.id }, doneSchema));
  return (
    <>
      <div className="flex items-center gap-10">
        <TeamFace mate={bot} mainBot={mainBot} size={24} />
        <h3 className="m-0 text-spoken leading-22 font-semibold tracking-ask whitespace-nowrap">
          {`${bot.name} is `}
          <span className={cn('work-verb', isWaiting && 'text-amber')}>
            {isWaiting ? 'waiting for you' : 'on your Mac'}
          </span>
        </h3>
        <span className="ml-auto text-label leading-22 text-text-quiet tabular-nums">
          <Elapsed since={startedAt} />
        </span>
      </div>
      <StepList isLive>
        {steps.slice(-SHOWN_LIVE).map((step, place, shown) => (
          <MacStepRow key={step.at} step={step} isNow={place === shown.length - 1} />
        ))}
      </StepList>
      <div className="mt-6 ml-67 flex items-center gap-6">
        <span className="mr-auto min-w-0 truncate text-label leading-22 text-text-quiet">{where}</span>
        <button
          type="button"
          disabled={isBusy('mac-show')}
          onClick={() => ask('mac-show')}
          className={SMALL_BUTTON}
        >
          Show me
        </button>
        <button
          type="button"
          disabled={isBusy('mac-stop')}
          onClick={() => ask('mac-stop')}
          className={SMALL_BUTTON}
        >
          Stop
        </button>
      </div>
    </>
  );
}

function DoneMac({ work, rowId }: { work: MacWork; rowId: string }) {
  const { steps, status, startedAt, endedAt = startedAt } = work;
  const [isOpen, setIsOpen] = useKeptState(`mac ${rowId}`, false);
  const isDone = status === 'done';
  const count = `${steps.length} step${steps.length === 1 ? '' : 's'}`;
  return (
    <>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => keepEndInView(() => setIsOpen(!isOpen))}
        className="flex items-center gap-10 py-4 text-start text-small leading-22"
      >
        <span
          className={cn(
            'grid size-20 flex-none place-items-center rounded-half',
            isDone ? 'bg-work-all-done text-green' : 'bg-fill text-text-quiet',
          )}
        >
          <StepIcon name={isDone ? 'check' : 'stop'} size={11} weight={2} />
        </span>
        <b className="font-medium">{ENDINGS[status]}</b>
        <span className="min-w-0 truncate text-text-faint">
          {`${count} · ${durationWords(endedAt - startedAt)}`}
        </span>
        <span className={cn('work-chevron-motion grid text-text-faint', isOpen && 'rotate-180')}>
          <StepIcon name="chevron" />
        </span>
      </button>
      {isOpen && (
        <StepList>
          {steps.map(step => (
            <MacStepRow key={step.at} step={step} isNow={false} />
          ))}
        </StepList>
      )}
    </>
  );
}
