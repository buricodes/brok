import { useEffect, useState } from 'react';
import type { Work } from '@shared/usage.ts';
import { ProblemNote } from '@/components/ProblemNote.tsx';
import { MoveAway } from './MoveAway.tsx';
import { useMovedAway } from './useMovedAway.ts';
import { useWeek } from '../useUsageData.ts';
import { WaitingWeek } from './WaitingUsage.tsx';
import { WeekChart } from './WeekChart.tsx';
import { curveOf, forecastOf, startedWeek } from './weekCurve.ts';
import { WeekHeadline } from './WeekHeadline.tsx';

const LEAST_MOVE = 0.01;
let wasShown = false;

interface WeekUsageProps {
  work?: Work;
  onGoTo: (page: string) => void;
}

export function WeekUsage({ work, onGoTo }: WeekUsageProps) {
  const { data, error, dataUpdatedAt: now } = useWeek();
  const { moved, shares, toggle } = useMovedAway();
  const [isFirstTime] = useState(!wasShown);
  useEffect(() => () => void (wasShown = true), []);

  if (!data && error) return <ProblemNote message={error.message} />;
  if (!data) return <WaitingWeek />;
  if (!data.weekly)
    return <Note>This account has no weekly limit to show. Everything your Bots did is below.</Note>;
  const week = startedWeek(data);
  if (!week) return <WeekHeadline used={data.weekly.percent} />;

  const curve = curveOf(week, shares, now);
  const isCurveMoved = Object.values(shares).some(share => share > LEAST_MOVE);
  const workers = work?.bots.filter(bot => week.bots[bot.id]) ?? [];
  return (
    <>
      <WeekHeadline
        used={Math.round(curve.used)}
        isThought={Object.values(moved).some(Boolean)}
        forecast={forecastOf(week, curve).words}
        session={data.session}
      />
      <WeekChart
        week={week}
        curve={curve}
        original={isCurveMoved ? curveOf(week, {}, now) : null}
        isFirstTime={isFirstTime}
      />
      {work && workers.length > 0 && (
        <MoveAway bots={workers} mainBot={work.main} moved={moved} onToggle={toggle} onGoTo={onGoTo} />
      )}
      <p className="mt-10 text-action leading-20 text-pretty text-dim">
        The curve follows each Bot's work, scaled to the figure Claude gives. Your own use of Claude counts in
        it too.
      </p>
    </>
  );
}

function Note({ children }: { children: string }) {
  return <p className="mt-18 text-pretty text-dim">{children}</p>;
}
