import { AppLogo } from '@/components/AppLogo.tsx';
import { cn } from '@/lib/cn.ts';

export type MarkState = 'still' | 'waiting' | 'arrived' | 'out';

const RING = 'absolute start-1/2 top-1/2 size-[calc(var(--logo)*1.95)] m-[calc(var(--logo)*-0.975)]';

const LOGO_LOOKS: Record<MarkState, string> = {
  still: '',
  waiting: 'animate-breathing',
  arrived: 'animate-touchdown',
  out: '[filter:grayscale(1)_brightness(0.75)]',
};

interface AppMarkProps {
  kind: string;
  name: string;
  size: number;
  state?: MarkState;
  className?: string;
  logoClassName?: string;
}

export function AppMark(props: AppMarkProps) {
  const { kind, name, size, state = 'still', className, logoClassName = 'app-logo-motion' } = props;
  return (
    <span
      data-mark
      style={{ '--logo': `${size}px` }}
      className={cn(
        'relative grid flex-none place-items-center',
        className ?? 'h-44 w-[calc(var(--logo)*1.4)]',
        state === 'arrived' &&
          'after:pointer-events-none after:absolute after:start-1/2 after:top-1/2 after:m-[calc(var(--logo)*-0.975)] after:size-[calc(var(--logo)*1.95)] after:animate-burst after:rounded-half after:border-2 after:border-solid after:border-ok',
      )}
    >
      <AppLogo kind={kind} name={name} size={size} className={cn(logoClassName, LOGO_LOOKS[state])} />
      <svg
        viewBox="0 0 48 48"
        aria-hidden="true"
        className={cn(
          RING,
          'pointer-events-none overflow-visible transition-opacity duration-200 ease-out',
          state === 'waiting' || state === 'arrived' ? 'opacity-100' : 'opacity-0',
        )}
      >
        <circle
          pathLength="100"
          cx="24"
          cy="24"
          r="22"
          fill="none"
          strokeWidth="2"
          strokeLinecap="round"
          className={cn(
            'ring-motion origin-center',
            state === 'waiting' && 'animate-turn',
            state === 'arrived'
              ? 'stroke-ok [stroke-dasharray:100_0]'
              : 'stroke-pink-mid [stroke-dasharray:26_74]',
          )}
        />
      </svg>
    </span>
  );
}
