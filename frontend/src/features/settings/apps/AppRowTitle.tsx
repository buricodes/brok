import type { App } from '@shared/apps.ts';
import { cn } from '@/lib/cn.ts';

interface AppRowTitleProps {
  app: App;
  title: string;
  note: string;
  isWaiting: boolean;
  isWarning: boolean;
  onOpenRules: (() => void) | undefined;
}

export function AppRowTitle({ app, title, note, isWaiting, isWarning, onOpenRules }: AppRowTitleProps) {
  const small = (
    <small
      key={note}
      className={cn(
        'block text-note wrap-anywhere',
        isWaiting ? 'shimmer animate-shimmer-reword' : 'animate-word-in',
        !isWaiting && (isWarning ? 'text-amber' : 'text-dim'),
      )}
    >
      {note}
    </small>
  );
  if (!onOpenRules)
    return (
      <div className="min-w-0 flex-[1_1_150px]">
        <b className="block text-control font-strong wrap-anywhere">{title}</b>
        {small}
      </div>
    );
  return (
    <button
      type="button"
      aria-label={`${app.full || app.name}, ${note}. See what your Bots may do there`}
      onClick={onOpenRules}
      className="group/title min-h-44 min-w-0 flex-[1_1_150px] py-2 text-start"
    >
      <b className="block text-control font-strong wrap-anywhere">
        {title}
        <svg
          width="12"
          height="12"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="arrow-motion ms-6 inline align-[-1px] text-more group-hover/title:translate-x-3 group-hover/title:text-brightest"
        >
          <path d="m6 3.5 4.5 4.5L6 12.5" />
        </svg>
      </b>
      {small}
    </button>
  );
}
