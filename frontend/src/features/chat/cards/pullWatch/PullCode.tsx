import type { CodeLine } from '@shared/pullWatch.ts';
import { cn } from '@/lib/cn.ts';

const LOOKS: Record<CodeLine['kind'], string> = {
  same: 'text-dim',
  old: 'text-line-old line-through',
  new: 'line-new text-text',
};
const SPOKEN: Record<CodeLine['kind'], string> = { same: '', old: 'Removed: ', new: 'Added: ' };

interface PullCodeProps {
  lines: CodeLine[];
  name: string;
}

export function PullCode({ lines, name }: PullCodeProps) {
  if (!lines.length) return null;
  return (
    <div
      role="region"
      aria-label={`Changed lines in ${name}`}
      tabIndex={0}
      className="mt-12 max-w-code overflow-x-auto overscroll-x-contain font-mono text-line"
    >
      <div className="w-max min-w-full">
        {lines.map(({ kind, number, text }, place) => (
          <div key={place} className={cn('grid grid-cols-line rounded-mark whitespace-pre', LOOKS[kind])}>
            <span aria-hidden="true" className="text-line-number select-none">
              {number}
            </span>
            <span>
              {SPOKEN[kind] && <span className="sr-only">{SPOKEN[kind]}</span>}
              {text || ' '}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
