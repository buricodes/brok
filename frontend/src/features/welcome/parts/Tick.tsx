import { cn } from '@/lib/cn.ts';

export function Tick({ className, label }: { className?: string; label?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-label={label}
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('fill-none stroke-ready', className)}
    >
      <path d="M3 8.5l3.4 3.4L13 5" />
    </svg>
  );
}
