import { cn } from '@/lib/cn.ts';
import { capsOf, type Shortcut } from './shortcuts.ts';
import type { Standing } from './useShortcuts.ts';

interface ShortcutRowProps {
  shortcut: Shortcut;
  standing: Standing;
  isPointedAt: boolean;
  litCaps: string[];
  onPoint: (isPointedAt: boolean) => void;
}

const ROW = 'fade-motion flex min-h-28 items-center justify-between gap-12 rounded-segment px-8 text-small';

export function ShortcutRow({ shortcut, standing, isPointedAt, litCaps, onPoint }: ShortcutRowProps) {
  const { does, how } = shortcut;
  const isLit = isPointedAt || standing === 'lit';
  return (
    <li
      data-standing={standing}
      onPointerEnter={() => onPoint(true)}
      onPointerLeave={() => onPoint(false)}
      className={cn(
        ROW,
        isLit ? 'text-text' : 'text-device-hover',
        isPointedAt && 'bg-hairline',
        standing === 'faded' && 'opacity-28',
      )}
    >
      <span>{does}</span>
      <span className="flex flex-none items-center gap-3 text-label text-count">
        {how === 'hold' && 'hold'}
        {capsOf(shortcut).map(cap => (
          <kbd
            key={cap}
            className={cn(
              'key-motion grid h-20 min-w-20 place-items-center rounded-code px-5 font-sans text-cap',
              isLit && litCaps.includes(cap) ? 'translate-y-1 bg-text text-page' : 'bg-undo text-muted',
            )}
          >
            {cap}
          </kbd>
        ))}
        {how === 'twice' && 'twice'}
      </span>
    </li>
  );
}
