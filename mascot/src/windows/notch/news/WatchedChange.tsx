import { cn } from '@/lib/cn.ts';

const LONG = 26;

export const WatchedChange = ({ from, to }: { from: string; to: string }) => (
  <div className={cn('wch', (from + to).length > LONG && 'long')}>
    {from && <s>{from}</s>}
    <b>{to}</b>
  </div>
);
