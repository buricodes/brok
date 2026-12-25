import { cn } from '@/lib/cn.ts';

export const ConnectedTick = ({ hasArrived }: { hasArrived: boolean }) => (
  <span
    className={cn(
      'ms-10 inline-grid size-20 place-items-center rounded-half bg-switch-on align-[-3px]',
      hasArrived && 'animate-connected',
    )}
  >
    <svg
      width="11"
      height="11"
      viewBox="0 0 16 16"
      fill="none"
      stroke="#fff"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path
        pathLength="1"
        d="M3 8.5 6.5 12 13 4.5"
        className={cn('[stroke-dasharray:1]', hasArrived && 'animate-connected-tick')}
      />
    </svg>
  </span>
);
