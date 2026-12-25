import type { ReactNode } from 'react';
import { cn } from '@/lib/cn.ts';
import { PageButton, type ButtonLook } from '@/components/PageButton.tsx';
import { usePageTools } from './tools.ts';

export interface Action {
  label: string;
  look?: ButtonLook;
  icon?: ReactNode;
  isOff?: boolean;
  isFocused?: boolean;
  onPress: () => unknown;
}

interface ActionsProps {
  actions: Action[];
  isStill?: boolean;
  children?: ReactNode;
}

export function Actions({ actions, isStill, children }: ActionsProps) {
  const { attempt } = usePageTools();
  return (
    <div className="mt-16 flex flex-wrap items-center gap-8">
      {children}
      {actions.map(({ label, look = 'plain', icon, isOff, isFocused, onPress }, place) => (
        <PageButton
          key={place}
          look={look}
          disabled={isOff}
          autoFocus={isFocused}
          onClick={() => attempt(onPress)}
          className={cn(
            !isStill &&
              look !== 'link' &&
              'press-motion inline-flex items-center gap-7 enabled:active:scale-96',
          )}
        >
          {icon}
          {label}
        </PageButton>
      ))}
    </div>
  );
}
