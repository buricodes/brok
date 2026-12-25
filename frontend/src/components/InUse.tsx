import { cn } from '@/lib/cn.ts';

export function InUse() {
  return (
    <span
      className={cn(
        'press-motion inline-flex min-h-32 flex-none cursor-default items-center justify-center rounded-field px-13',
        'text-action font-strong tracking-control whitespace-nowrap text-muted hover:bg-chip active:scale-96',
      )}
    >
      In use
    </span>
  );
}
