import type { PropsWithChildren, ReactNode } from 'react';
import { cn } from '@/lib/cn.ts';

interface SettingRowProps extends PropsWithChildren {
  title: string;
  note?: ReactNode;
  isNoteOneLine?: boolean;
  picture?: ReactNode;
  menuFor?: Record<`data-${string}`, string>;
}

export function SettingRow({ title, note, isNoteOneLine, picture, menuFor, children }: SettingRowProps) {
  return (
    <div
      {...menuFor}
      className="flex min-h-56 items-center gap-14 border-b border-rule py-9 last:border-b-0 max-roomy:flex-wrap"
    >
      {picture}
      <div className="min-w-0 flex-1">
        <b className="font-strong wrap-anywhere">{title}</b>
        {note && (
          <small className={cn('block text-note text-dim', isNoteOneLine ? 'truncate' : 'wrap-anywhere')}>
            {note}
          </small>
        )}
      </div>
      {children}
    </div>
  );
}
