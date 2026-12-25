import type { Routine, RoutineRun } from '../types.ts';
import { addSeen, setLighter } from './repository.ts';

const LONGEST_REPORT = 1500;

const trialOf = (run: RoutineRun, said?: string) => ({
  costUsd: run.costUsd || 0,
  ms: run.finishedAt! - run.startedAt,
  fetched: run.fetched,
  fresh: run.fresh,
  said: String(said || '').slice(0, LONGEST_REPORT),
});

function lastUsualReport({ recent = [] }: Routine, run: RoutineRun) {
  const usual = recent.filter(({ ok, said, at }) => ok && said && at !== run.startedAt);
  return usual.at(-1)?.said || '';
}

export function done(
  routine: Routine,
  run: RoutineRun,
  isOk: boolean,
  said: string | undefined,
  ids: string[],
) {
  if (isOk && ids?.length) addSeen(routine, ids);
  if (run.reason !== 'trial' || routine.lighter?.status !== 'trial') return;
  if (isOk)
    setLighter(routine, {
      status: 'ready',
      trial: trialOf(run, said),
      normalSaid: lastUsualReport(routine, run),
    });
  else setLighter(routine, { status: 'failed', why: said || 'The trial run did not finish.' });
}
