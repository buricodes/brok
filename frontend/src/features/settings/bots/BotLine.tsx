import type { PropsWithChildren } from 'react';

interface BotLineProps extends PropsWithChildren {
  title: string;
  note?: string;
}

export function BotLine({ title, note, children }: BotLineProps) {
  return (
    <div className="flex min-h-34 items-center gap-14 max-roomy:flex-wrap">
      <span className="min-w-0 flex-1">
        {title}
        {note && <small className="block text-note text-dim">{note}</small>}
      </span>
      {children}
    </div>
  );
}
