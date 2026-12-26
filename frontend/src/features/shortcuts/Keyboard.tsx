import { useMemo } from 'react';
import { cn } from '@/lib/cn.ts';
import { keyRows, litKeys } from './keyRows.ts';

interface KeyboardProps {
  caps: string[];
  isTappedTwice: boolean;
}

export function Keyboard({ caps, isTappedTwice }: KeyboardProps) {
  const rows = useMemo(() => keyRows(), []);
  const lit = litKeys(rows, caps);
  return (
    <div
      aria-hidden="true"
      className="grid flex-none gap-4 border-0 border-t border-solid border-rule px-16 pt-12 pb-16"
    >
      {rows.map((row, line) => (
        <div key={line} className="flex gap-4">
          {row.map(({ id, name, width }) => (
            <span
              key={id}
              data-lit={lit.has(id) || undefined}
              style={{ flexGrow: width }}
              className={cn(
                'key-motion grid h-23 min-w-0 basis-0 place-items-center rounded-code text-keycap',
                lit.has(id)
                  ? 'translate-y-1.5 bg-text font-semibold text-page'
                  : 'bg-key text-key-text shadow-key',
                lit.has(id) && isTappedTwice && 'animate-key-twice',
              )}
            >
              {name}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
