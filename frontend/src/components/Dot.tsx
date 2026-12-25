import { cn } from '@/lib/cn.ts';

const TONES = { good: 'bg-ok', tight: 'bg-amber', off: 'shadow-dot-off' };

export function Dot({ tone = 'good' }: { tone?: keyof typeof TONES }) {
  return <i className={cn('size-7 flex-none rounded-half', TONES[tone])} />;
}
