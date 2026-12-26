import { useQuery } from '@tanstack/react-query';
import { liveReadingSchema, type LiveReading } from '@shared/work.ts';
import { callBrok } from '@/lib/api.ts';
import { durationWords } from '@/lib/duration.ts';
import { useNow } from '@/lib/useNow.ts';
import { StopStep } from '../work/StopStep.tsx';

const LOOK_AGAIN_MS = 2000;
const WORTH_COUNTING_MS = 5000;

const LINE = 'flex min-h-40 max-w-full items-center gap-10 rounded-bubble bg-raised px-16 text-small';
const STOP =
  'inline-flex h-26 shrink-0 items-center gap-5 rounded-pill px-10 text-label leading-22 font-medium text-work-figure hover:bg-fill disabled:opacity-50';

function Thought({ since }: { since?: number }) {
  const spent = useNow(1000) - (since ?? Infinity);
  return (
    <div className={LINE}>
      <span className="size-12 shrink-0 animate-turning rounded-half border-[1.5px] border-solid border-ghost-ring border-t-text" />
      <span className="min-w-0 flex-1 truncate text-text-quiet tabular-nums">
        Thinking{spent >= WORTH_COUNTING_MS && ` · ${durationWords(spent)}`}
      </span>
    </div>
  );
}

function LeftRunning({ command, botId }: { command: LiveReading['commands'][number]; botId: string }) {
  return (
    <div className={LINE}>
      <span className="shrink-0 text-text-quiet">Still running</span>
      <code title={command.cmd} className="min-w-0 flex-1 truncate font-mono text-label text-text">
        {command.cmd}
      </code>
      <span className="shrink-0 text-text-quiet tabular-nums">{durationWords(command.secs * 1000)}</span>
      <StopStep botId={botId} className={STOP} words="Stop it" />
    </div>
  );
}

export function Thinking({ botId }: { botId: string }) {
  const { data } = useQuery({
    queryKey: ['live reading', botId],
    queryFn: () => callBrok('live', { agentId: botId }, liveReadingSchema),
    refetchInterval: LOOK_AGAIN_MS,
    gcTime: LOOK_AGAIN_MS,
  });
  const command = data?.isResting ? data.commands[0] : undefined;
  return (
    <div className="flex pt-10 pb-2">
      {command ? <LeftRunning command={command} botId={botId} /> : <Thought since={data?.lastActAt} />}
    </div>
  );
}
