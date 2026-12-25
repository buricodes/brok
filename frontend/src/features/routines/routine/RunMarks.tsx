import type { RoutineRun } from '@shared/routines.ts';
import { cn } from '@/lib/cn.ts';

const STEP_MS = 24;

const LOOKS: Record<string, string> = {
  failed: 'h-22 bg-amber',
  running: 'h-12 bg-pink-mid',
};

export function RunMarks({ runs }: { runs: RoutineRun[] }) {
  const failed = runs.filter(run => run.s === 'failed').length;
  return (
    <span
      role="img"
      aria-label={runs.length ? `Last ${runs.length} runs, ${failed} failed` : 'No runs yet'}
      className="h-24 roomy:flex max-roomy:[display:none] items-end justify-end gap-5"
    >
      {runs.map((run, place) => (
        <i
          key={run.at}
          style={{ animationDelay: `${place * STEP_MS}ms` }}
          className={cn(
            'run-motion w-4 origin-bottom animate-sprout rounded-line',
            LOOKS[run.s] ?? 'h-12 bg-run',
          )}
        />
      ))}
    </span>
  );
}
