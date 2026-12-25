import type { ReactNode } from 'react';

interface FileLineProps {
  title: string;
  note?: ReactNode;
  children?: ReactNode;
}

export function FileLine({ title, note, children }: FileLineProps) {
  return (
    <div className="flex min-h-50 items-start gap-14 border-b border-rule py-12">
      <div className="min-w-0 flex-1">
        <b className="block font-strong wrap-anywhere">{title}</b>
        {note && <small className="block text-note text-dim">{note}</small>}
      </div>
      {children}
    </div>
  );
}
