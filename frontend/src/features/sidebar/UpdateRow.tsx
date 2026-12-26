import type { UpdateProgress } from '@shared/update.ts';
import { cn } from '@/lib/cn.ts';
import { UpdateIcon } from './UpdateIcon.tsx';
import { ACTIONS, wordsOfUpdate, type UpdateWords } from './updateWords.ts';

export interface UpdateRowNews {
  version: string;
  progress: UpdateProgress | null;
  isDone: boolean;
}

interface UpdateRowProps extends UpdateRowNews {
  onAction: (action: NonNullable<UpdateWords['action']>) => void;
}

const WHOLE = 100;

export function UpdateRow({ version, progress, isDone, onAction }: UpdateRowProps) {
  const { title, note, action } = wordsOfUpdate(version, progress, isDone);
  const isLoading = progress?.phase === 'download' || progress?.phase === 'check';
  const percent = progress?.phase === 'download' ? progress.percent : null;
  return (
    <div
      className={cn(
        'relative mx-16 flex items-center gap-8 py-8 text-control leading-20 font-medium',
        note ? 'min-h-56' : 'min-h-44',
        note && action && 'flex-wrap',
      )}
    >
      <span className="grid w-36 flex-none place-items-center text-text-soft">
        <UpdateIcon progress={progress} isDone={isDone} />
      </span>
      <span className={cn('min-w-0 flex-1', note && action && 'basis-150')}>
        <span role="status" className="block wrap-anywhere">
          {title}
        </span>
        {note && <span className="block text-label font-normal wrap-anywhere text-text-soft">{note}</span>}
      </span>
      {percent !== null && <span className="flex-none text-detail tabular-nums">{percent}%</span>}
      {action && (
        <button
          type="button"
          onClick={() => onAction(action)}
          className={cn(
            'relative grid h-28 flex-none animate-swap place-items-center rounded-full bg-text px-12 text-detail leading-20 text-page transition-[scale,background-color] duration-150 ease-out after:absolute after:-inset-x-4 after:-inset-y-8 hover:bg-brightest active:scale-96',
            note && 'ms-44',
          )}
        >
          {ACTIONS[action]}
        </button>
      )}
      {isLoading && <Bar progress={progress} />}
    </div>
  );
}

const Bar = ({ progress }: { progress: UpdateProgress }) => (
  <span
    role="progressbar"
    aria-label="Update"
    aria-valuemin={0}
    aria-valuemax={WHOLE}
    aria-valuenow={progress.percent ?? undefined}
    className="absolute inset-x-0 bottom-0 h-2 overflow-hidden rounded-full bg-track"
  >
    <span
      style={{ '--part': (progress.percent ?? 0) / WHOLE }}
      className={cn(
        'block h-full origin-left scale-x-(--part) rounded-full bg-text transition-[scale,opacity] duration-1000 ease-linear',
        progress.isOffline && 'opacity-40',
      )}
    />
  </span>
);
