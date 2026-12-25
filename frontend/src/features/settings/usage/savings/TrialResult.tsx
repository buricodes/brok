import type { LightTip } from '@shared/savings.ts';
import { cn } from '@/lib/cn.ts';

interface Run {
  costUsd: number;
  ms: number;
}

function inMinutes(ms: number) {
  const minutes = Math.max(1, Math.round(ms / 60_000));
  return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
}

interface TrialResultProps {
  tip: LightTip;
  isReading: boolean;
}

export function TrialResult({ tip: { normal, normalSaid, trial }, isReading }: TrialResultProps) {
  if (!trial) return null;
  const most = Math.max(normal?.costUsd ?? 0, trial.costUsd, 0.0001);
  return (
    <>
      <div className="mt-16 grid gap-8 text-detail text-legend tabular-nums">
        {normal && <RunBar name="Usual run" run={normal} most={most} />}
        <RunBar name="Trial run" run={trial} most={most} isTrial />
      </div>
      {isReading && (
        <div className="mt-16 grid gap-20 wide:grid-cols-2 max-wide:gap-14">
          <Report title="What the last usual run said" text={normalSaid || 'No report was kept.'} />
          <Report title="What the trial run said" text={trial.said || 'It had nothing to report.'} />
        </div>
      )}
    </>
  );
}

interface RunBarProps {
  name: string;
  run: Run;
  most: number;
  isTrial?: boolean;
}

function RunBar({ name, run, most, isTrial = false }: RunBarProps) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-14 gap-y-4 wide:grid-cols-[96px_minmax(0,1fr)_150px]">
      <span>{name}</span>
      <i
        className={cn(
          'h-10 origin-left animate-grow-late rounded-bar max-wide:col-span-full max-wide:row-start-2',
          isTrial ? 'bg-pink' : 'bg-bar',
        )}
        style={{ width: `${Math.max(1, (run.costUsd / most) * 100).toFixed(1)}%` }}
      />
      <span>{`$${run.costUsd.toFixed(2)}, ${inMinutes(run.ms)}`}</span>
    </div>
  );
}

function Report({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <h5 className="mt-0 mb-4 text-note font-semibold text-caption">{title}</h5>
      <p
        tabIndex={0}
        className="mt-0 max-h-180 max-w-reading overflow-y-auto overscroll-contain text-detail text-pretty wrap-anywhere whitespace-pre-wrap text-dim"
      >
        {text}
      </p>
    </div>
  );
}
