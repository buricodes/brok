import type { UpdateProgress } from '@shared/update.ts';

const LINES = {
  ready: ['M12 3v12M7 10l5 5 5-5', 'M5 21h14'],
  wait: ['M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18', 'M12 7v5l3 2'],
  check: ['M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z', 'M9 12l2 2 4-4'],
  trouble: ['M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18', 'M12 7v6M12 17v.01'],
  done: ['M5 12.5l4.5 4.5L19 7.5'],
};

function lookOf(progress: UpdateProgress | null, isDone: boolean): keyof typeof LINES {
  if (!progress) return isDone ? 'done' : 'ready';
  if (progress.phase === 'failed') return 'trouble';
  if (progress.isOffline || progress.phase === 'wait') return 'wait';
  return progress.phase === 'check' ? 'check' : 'ready';
}

export function UpdateIcon({ progress, isDone }: { progress: UpdateProgress | null; isDone: boolean }) {
  if (progress?.phase === 'restart')
    return (
      <i className="size-14 animate-updating rounded-half border-1.5 border-solid border-fill-strong border-t-text" />
    );
  const look = lookOf(progress, isDone);
  const isMoving = !!progress && look === 'ready';
  return (
    <svg
      key={look}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="size-18 animate-swap"
    >
      {LINES[look].map((line, place) => (
        <path key={line} d={line} className={isMoving && place === 0 ? 'animate-arriving' : undefined} />
      ))}
    </svg>
  );
}
