import type { MouseEvent } from 'react';
import { SoftButton, type SoftButtonProps } from '@/components/SoftButton.tsx';

export const CarefulButton = ({ onClick, ...rest }: SoftButtonProps) => (
  <SoftButton
    onClick={(event: MouseEvent<HTMLButtonElement>) => {
      if (event.detail < 2) onClick?.(event);
    }}
    {...rest}
  />
);
