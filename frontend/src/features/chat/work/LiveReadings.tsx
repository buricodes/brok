import { Fragment, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { liveReadingSchema, type LiveReading } from '@shared/work.ts';
import { callBrok } from '@/lib/api.ts';
import { cn } from '@/lib/cn.ts';
import { durationWords } from '@/lib/duration.ts';
import { useIsShown } from '@/lib/useIsShown.ts';
import { factsOf, quietFor } from './readings.ts';

const LOOK_AGAIN_MS = 2000;

export function LiveReadings({ botId }: { botId: string }) {
  const place = useRef<HTMLDivElement>(null);
  const isShown = useIsShown(place);
  const { data, dataUpdatedAt } = useQuery({
    queryKey: ['live reading', botId],
    queryFn: () => callBrok('live', { agentId: botId }, liveReadingSchema),
    enabled: isShown,
    refetchInterval: LOOK_AGAIN_MS,
    gcTime: LOOK_AGAIN_MS,
  });
  return (
    <div
      ref={place}
      className="flex min-h-20 flex-wrap items-center gap-8 text-action leading-22 text-text-quiet"
    >
      {data?.running ? (
        <Facts reading={data} at={dataUpdatedAt} />
      ) : (
        <span className="text-dim">Checking…</span>
      )}
    </div>
  );
}

function Facts({ reading, at }: { reading: LiveReading; at: number }) {
  const quietMs = quietFor(reading, at);
  return (
    <>
      {factsOf(reading).map(({ before = '', figure, after = '' }, place) => (
        <Fragment key={before + after}>
          {place > 0 && <span className="text-work-dot">·</span>}
          {before}
          {figure && <span className="text-work-figure tabular-nums">{figure}</span>}
          {after}
        </Fragment>
      ))}
      <span className={cn('ml-auto inline-flex items-center gap-6', quietMs ? 'text-amber' : 'text-green')}>
        <i
          className={cn(
            'size-6 rounded-half',
            quietMs ? 'bg-amber' : 'animate-recording bg-green motion-reduce:animate-none',
          )}
        />
        {quietMs ? `quiet for ${durationWords(quietMs)}` : 'moving'}
      </span>
    </>
  );
}
