import type { ButtonHTMLAttributes, MouseEvent } from 'react';
import { cn } from '@/lib/cn.ts';

export interface PressProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> {
  onPress: () => unknown;
}

export function Press({ onPress, ...rest }: PressProps) {
  const press = (event: MouseEvent) => {
    event.stopPropagation();
    void onPress();
  };
  return <button type="button" {...rest} onClick={press} />;
}

export const Button = ({ className, ...rest }: PressProps) => (
  <Press {...rest} className={cn('btn', className)} />
);
export const MainButton = ({ className, ...rest }: PressProps) => (
  <Press {...rest} className={cn('btn pri', className)} />
);
export const IconButton = ({ className, ...rest }: PressProps) => (
  <Press {...rest} className={cn('icon', className)} />
);
