import type { ReactNode, Ref } from 'react';
import { cn } from '@/lib/cn.ts';

interface AskCardProps {
  className: string;
  children: ReactNode;
  ref?: Ref<HTMLDivElement>;
  role?: 'status';
  label?: string;
}

export const AskCard = ({ className, children, ref, role, label }: AskCardProps) => (
  <div ref={ref} className="calm-if-asked flex flex-col items-start pt-10 pb-2">
    <section role={role} aria-label={label} className={cn('pt-6 pb-8 ps-4', className)}>
      {children}
    </section>
  </div>
);

const TITLE = 'm-0 animate-ask-in tracking-ask text-balance wrap-anywhere';
export const OPEN_TITLE = cn(TITLE, 'text-figure font-semibold');
export const APP_CLOSED_TITLE = cn(TITLE, 'text-control font-medium text-dim');
export const CLOSED_TITLE = cn(TITLE, 'text-control leading-24 font-medium text-dim');

const WORDS = 'mx-0 mb-0 w-fit text-pretty wrap-anywhere';
const LOOKS = {
  plain: 'mt-4 animate-ask-words text-asking text-legend',
  closed: 'mt-0 animate-ask-words text-closed-ask text-legend',
  more: 'mt-4 animate-ask-words text-closed-ask text-legend',
  busy: 'shimmer mt-4 animate-ask-shimmer text-asking',
};

export const AskWords = ({ look = 'plain', ...rest }: AskWordsProps) => (
  <p className={cn(WORDS, LOOKS[look])} {...rest} />
);
interface AskWordsProps {
  look?: keyof typeof LOOKS;
  role?: 'status';
  children: ReactNode;
}

export const AskFault = ({ children, role }: { children: ReactNode; role?: 'alert' }) => (
  <p role={role} className={cn(WORDS, 'mt-4 animate-ask-words text-asking text-amber')}>
    {children}
  </p>
);

export const AskButtons = ({ children }: { children: ReactNode }) => (
  <div className="mt-12 flex flex-none animate-ask-buttons flex-wrap items-center gap-8 *:shrink">
    {children}
  </div>
);
